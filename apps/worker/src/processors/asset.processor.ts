import {
  AssetUploadStatus,
  AssetVisibilityPolicy,
  type PrismaClient,
} from "@designkardo/db";
import type { VerifyAndProcessAssetJobPayload } from "@designkardo/shared-types";
import {
  ALLOWED_IMAGE_EXTENSIONS,
  isAllowedAssetFile,
  normalizeExtension,
} from "@designkardo/validation";
import { UnrecoverableError } from "bullmq";
import { computeSha256, verifySha256 } from "../services/checksum.js";
import {
  generatePublicPreviewDerivatives,
  generateWatermarkedLockedThumbnail,
} from "../services/image-processor.js";
import { validateMagicBytes } from "../services/magic-bytes.js";
import type { WorkerStorageClient } from "../services/worker-storage.js";

export interface AssetProcessorDeps {
  db: PrismaClient;
  storage: WorkerStorageClient;
}

async function rejectAsset(
  db: PrismaClient,
  assetId: string,
  reason: string,
): Promise<never> {
  await db.productAsset.update({
    where: { id: assetId },
    data: {
      uploadStatus: AssetUploadStatus.REJECTED,
      rejectionReason: reason.slice(0, 500),
      isApprovedForPublic: false,
      publicPreviewKey: null,
      lockedThumbnailKey: null,
    },
  });

  await db.auditLog.create({
    data: {
      action: "ASSET_VERIFICATION_REJECTED",
      targetType: "ProductAsset",
      targetId: assetId,
      metadataJson: { reason },
    },
  });

  throw new UnrecoverableError(reason);
}

export async function processAssetJob(
  payload: VerifyAndProcessAssetJobPayload,
  deps: AssetProcessorDeps,
): Promise<{ assetId: string; status: "READY" }> {
  const { db, storage } = deps;

  const asset = await db.productAsset.findUnique({
    where: { id: payload.assetId },
  });
  if (!asset) {
    throw new UnrecoverableError(`ProductAsset ${payload.assetId} not found`);
  }

  await db.productAsset.update({
    where: { id: asset.id },
    data: { uploadStatus: AssetUploadStatus.PROCESSING },
  });

  // Download original from private bucket only
  const buffer = await storage.getObjectBuffer("private", asset.privateStorageKey);

  // 1. Validate size & extension/MIME policy
  const policyCheck = isAllowedAssetFile({
    fileExtension: asset.fileExtension,
    mimeType: asset.mimeType,
    fileSizeBytes: buffer.byteLength,
  });
  if (!policyCheck.valid) {
    return rejectAsset(db, asset.id, policyCheck.reason ?? "Invalid file policy");
  }

  // 2. Validate magic bytes
  const magicCheck = validateMagicBytes(buffer, asset.fileExtension);
  if (!magicCheck.valid) {
    return rejectAsset(db, asset.id, magicCheck.reason ?? "Magic-byte mismatch");
  }

  // 3. Verify SHA-256 checksum if expected
  const actualChecksum = computeSha256(buffer);
  const expectedChecksum = payload.expectedChecksumSha256 ?? asset.checksumSha256;
  if (expectedChecksum && !verifySha256(buffer, expectedChecksum)) {
    return rejectAsset(db, asset.id, "SHA-256 checksum verification failed");
  }

  const ext = normalizeExtension(asset.fileExtension);
  const isImage = ALLOWED_IMAGE_EXTENSIONS.includes(
    ext as (typeof ALLOWED_IMAGE_EXTENSIONS)[number],
  );

  let publicPreviewKey: string | null = null;
  let lockedThumbnailKey: string | null = null;

  // 4. Generate derivatives ONLY from private source and NEVER expose private original
  if (isImage) {
    if (
      asset.visibilityPolicy === AssetVisibilityPolicy.PUBLIC_PREVIEW &&
      asset.isApprovedForPublic
    ) {
      const { webpBuffer, avifBuffer } =
        await generatePublicPreviewDerivatives(buffer);

      const basePublicKey = `products/${asset.productId}/previews/${asset.id}`;
      await storage.uploadObject({
        bucketType: "public",
        key: `${basePublicKey}.webp`,
        body: webpBuffer,
        contentType: "image/webp",
      });
      await storage.uploadObject({
        bucketType: "public",
        key: `${basePublicKey}.avif`,
        body: avifBuffer,
        contentType: "image/avif",
      });

      publicPreviewKey = `${basePublicKey}.webp`;
    } else if (
      asset.visibilityPolicy === AssetVisibilityPolicy.LOCKED_WITH_PREVIEW
    ) {
      const watermarkedThumb = await generateWatermarkedLockedThumbnail(buffer);
      const thumbKey = `products/${asset.productId}/locked-thumbs/${asset.id}.webp`;

      await storage.uploadObject({
        bucketType: "public",
        key: thumbKey,
        body: watermarkedThumb,
        contentType: "image/webp",
      });

      lockedThumbnailKey = thumbKey;
    }
  }

  // 5. Mark READY
  await db.productAsset.update({
    where: { id: asset.id },
    data: {
      uploadStatus: AssetUploadStatus.READY,
      checksumSha256: actualChecksum,
      fileSizeBytes: BigInt(buffer.byteLength),
      publicPreviewKey,
      lockedThumbnailKey,
      rejectionReason: null,
      verifiedAt: new Date(),
    },
  });

  await db.auditLog.create({
    data: {
      action: "ASSET_VERIFIED_READY",
      targetType: "ProductAsset",
      targetId: asset.id,
      metadataJson: {
        checksumSha256: actualChecksum,
        publicPreviewGenerated: Boolean(publicPreviewKey),
        lockedThumbnailGenerated: Boolean(lockedThumbnailKey),
      },
    },
  });

  return { assetId: asset.id, status: "READY" };
}
