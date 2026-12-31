import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  AssetCategory,
  AssetUploadStatus,
  AssetVisibilityPolicy,
} from "@designkardo/db";
import type {
  AuthenticatedUser,
  StorageProvider,
} from "@designkardo/shared-types";
import { isAllowedAssetFile, normalizeExtension } from "@designkardo/validation";
import { randomUUID } from "node:crypto";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.module";
import { AssetQueueService } from "../queue/queue.module";
import { STORAGE_PROVIDER } from "../storage/storage.constants";
import type {
  CompleteAssetUploadDto,
  InitiateAssetUploadDto,
  RejectAssetDto,
  ReorderAssetsDto,
  UpdateAssetDto,
} from "./dto/assets.dto";

export function toAdminAssetDto(asset: {
  id: string;
  productId: string;
  category: AssetCategory;
  title: string;
  description: string | null;
  displayOrder: number;
  visibilityPolicy: AssetVisibilityPolicy;
  uploadStatus: AssetUploadStatus;
  isApprovedForPublic: boolean;
  isPrimaryElevation: boolean;
  originalFileName: string;
  mimeType: string;
  fileExtension: string;
  fileSizeBytes: bigint;
  checksumSha256: string | null;
  publicPreviewKey: string | null;
  lockedThumbnailKey: string | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: asset.id,
    productId: asset.productId,
    category: asset.category,
    title: asset.title,
    description: asset.description,
    displayOrder: asset.displayOrder,
    visibilityPolicy: asset.visibilityPolicy,
    uploadStatus: asset.uploadStatus,
    isApprovedForPublic: asset.isApprovedForPublic,
    isPrimaryElevation: asset.isPrimaryElevation,
    originalFileName: asset.originalFileName,
    mimeType: asset.mimeType,
    fileExtension: asset.fileExtension,
    fileSizeBytes: asset.fileSizeBytes.toString(),
    checksumSha256: asset.checksumSha256,
    publicPreviewKey: asset.publicPreviewKey,
    lockedThumbnailKey: asset.lockedThumbnailKey,
    rejectionReason: asset.rejectionReason,
    createdAt: asset.createdAt,
    updatedAt: asset.updatedAt,
  };
}

@Injectable()
export class AssetsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
    private readonly assetQueue: AssetQueueService,
    private readonly audit: AuditService,
  ) {}

  private async ensureProductExists(productId: string) {
    const product = await this.prisma.client.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException("Product not found");
    }
  }

  private async findAssetOrThrow(productId: string, assetId: string) {
    const asset = await this.prisma.client.productAsset.findFirst({
      where: { id: assetId, productId },
    });
    if (!asset) {
      throw new NotFoundException("Product asset not found");
    }
    return asset;
  }

  async listAssets(productId: string) {
    await this.ensureProductExists(productId);
    const rows = await this.prisma.client.productAsset.findMany({
      where: { productId },
      orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    });
    return rows.map(toAdminAssetDto);
  }

  async initiateUpload(
    productId: string,
    dto: InitiateAssetUploadDto,
    actor: AuthenticatedUser,
  ) {
    await this.ensureProductExists(productId);

    const ext = normalizeExtension(dto.fileExtension);
    const fileCheck = isAllowedAssetFile({
      fileExtension: ext,
      mimeType: dto.mimeType,
      fileSizeBytes: dto.fileSizeBytes,
    });
    if (!fileCheck.valid) {
      throw new BadRequestException(fileCheck.reason ?? "Invalid file");
    }

    const assetId = randomUUID();
    // Server-controlled private key; never trust client-supplied storage keys
    const privateStorageKey = `products/${productId}/originals/${assetId}.${ext}`;

    const presigned = await this.storage.getPresignedUploadUrl({
      bucketType: "private",
      key: privateStorageKey,
      contentType: dto.mimeType,
      contentLength: dto.fileSizeBytes,
    });

    const asset = await this.prisma.client.productAsset.create({
      data: {
        id: assetId,
        productId,
        category: dto.category,
        title: dto.title,
        description: dto.description ?? null,
        displayOrder: dto.displayOrder ?? 0,
        visibilityPolicy:
          dto.visibilityPolicy ?? AssetVisibilityPolicy.PURCHASE_ONLY,
        uploadStatus: AssetUploadStatus.PENDING_UPLOAD,
        isApprovedForPublic: false,
        isPrimaryElevation: false,
        originalFileName: dto.originalFileName,
        mimeType: dto.mimeType,
        fileExtension: ext,
        fileSizeBytes: BigInt(dto.fileSizeBytes),
        privateStorageKey,
        uploadedByUserId: actor.userId,
      },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "ASSET_UPLOAD_INITIATED",
      targetType: "ProductAsset",
      targetId: asset.id,
      metadata: {
        productId,
        category: asset.category,
        visibilityPolicy: asset.visibilityPolicy,
      },
    });

    return {
      assetId: asset.id,
      uploadUrl: presigned.url,
      expiresAt: presigned.expiresAt,
    };
  }

  async completeUpload(
    productId: string,
    assetId: string,
    dto: CompleteAssetUploadDto,
    actor: AuthenticatedUser,
  ) {
    const asset = await this.findAssetOrThrow(productId, assetId);

    if (asset.uploadStatus !== AssetUploadStatus.PENDING_UPLOAD) {
      throw new BadRequestException(
        `Asset cannot be completed from status ${asset.uploadStatus}`,
      );
    }

    const meta = await this.storage.getObjectMetadata(
      "private",
      asset.privateStorageKey,
    );
    if (!meta || meta.contentLength <= 0) {
      throw new BadRequestException(
        "Uploaded object not found or empty in private storage",
      );
    }

    const sizeCheck = isAllowedAssetFile({
      fileExtension: asset.fileExtension,
      mimeType: asset.mimeType,
      fileSizeBytes: meta.contentLength,
    });
    if (!sizeCheck.valid) {
      throw new BadRequestException(
        sizeCheck.reason ?? "Uploaded file exceeds allowed size",
      );
    }

    const claim = await this.prisma.client.productAsset.updateMany({
      where: {
        id: asset.id,
        productId,
        uploadStatus: AssetUploadStatus.PENDING_UPLOAD,
      },
      data: {
        uploadStatus: AssetUploadStatus.UPLOADED_UNVERIFIED,
        fileSizeBytes: BigInt(meta.contentLength),
        ...(dto.checksumSha256
          ? { checksumSha256: dto.checksumSha256.toLowerCase() }
          : {}),
      },
    });
    if (claim.count === 0) {
      throw new BadRequestException("Asset upload was already completed");
    }

    const updated = await this.findAssetOrThrow(productId, asset.id);

    await this.assetQueue.enqueueVerifyAndProcess({
      assetId: asset.id,
      productId,
      privateStorageKey: asset.privateStorageKey,
      ...(dto.checksumSha256
        ? { expectedChecksumSha256: dto.checksumSha256.toLowerCase() }
        : {}),
    });

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "ASSET_UPLOAD_COMPLETED",
      targetType: "ProductAsset",
      targetId: asset.id,
      metadata: { productId, contentLength: meta.contentLength },
    });

    return toAdminAssetDto(updated);
  }

  async updateAsset(
    productId: string,
    assetId: string,
    dto: UpdateAssetDto,
    actor: AuthenticatedUser,
  ) {
    const existing = await this.findAssetOrThrow(productId, assetId);

    const leavingPublic =
      dto.visibilityPolicy !== undefined &&
      dto.visibilityPolicy !== AssetVisibilityPolicy.PUBLIC_PREVIEW;

    const updated = await this.prisma.client.productAsset.update({
      where: { id: existing.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.visibilityPolicy !== undefined
          ? { visibilityPolicy: dto.visibilityPolicy }
          : {}),
        ...(dto.displayOrder !== undefined ? { displayOrder: dto.displayOrder } : {}),
        ...(leavingPublic
          ? { isApprovedForPublic: false, publicPreviewKey: null }
          : {}),
      },
    });

    if (
      dto.visibilityPolicy === AssetVisibilityPolicy.PUBLIC_PREVIEW &&
      updated.uploadStatus === AssetUploadStatus.READY &&
      !updated.publicPreviewKey
    ) {
      await this.assetQueue.enqueueVerifyAndProcess({
        assetId: updated.id,
        productId,
        privateStorageKey: updated.privateStorageKey,
      });
    }

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "ASSET_UPDATED",
      targetType: "ProductAsset",
      targetId: updated.id,
      metadata: { productId },
    });

    return toAdminAssetDto(updated);
  }

  async approvePublicPreview(
    productId: string,
    assetId: string,
    actor: AuthenticatedUser,
  ) {
    const asset = await this.findAssetOrThrow(productId, assetId);

    if (asset.visibilityPolicy !== AssetVisibilityPolicy.PUBLIC_PREVIEW) {
      throw new BadRequestException(
        "Only assets with PUBLIC_PREVIEW policy can be approved for public display",
      );
    }

    if (asset.uploadStatus !== AssetUploadStatus.READY) {
      throw new BadRequestException(
        "Asset must pass verification (READY) before public approval",
      );
    }

    const approved = await this.prisma.client.productAsset.updateMany({
      where: {
        id: asset.id,
        productId,
        uploadStatus: AssetUploadStatus.READY,
        visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
      },
      data: { isApprovedForPublic: true },
    });
    if (approved.count === 0) {
      throw new BadRequestException(
        "Asset state changed concurrently and cannot be approved",
      );
    }
    const updated = await this.findAssetOrThrow(productId, asset.id);

    if (!updated.publicPreviewKey) {
      await this.assetQueue.enqueueVerifyAndProcess({
        assetId: updated.id,
        productId,
        privateStorageKey: updated.privateStorageKey,
      });
    }

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "ASSET_PUBLIC_APPROVED",
      targetType: "ProductAsset",
      targetId: updated.id,
      metadata: { productId },
    });

    return toAdminAssetDto(updated);
  }

  async rejectAsset(
    productId: string,
    assetId: string,
    dto: RejectAssetDto,
    actor: AuthenticatedUser,
  ) {
    const asset = await this.findAssetOrThrow(productId, assetId);

    const updated = await this.prisma.client.productAsset.update({
      where: { id: asset.id },
      data: {
        uploadStatus: AssetUploadStatus.REJECTED,
        rejectionReason: dto.reason,
        isApprovedForPublic: false,
        isPrimaryElevation: false,
        publicPreviewKey: null,
        lockedThumbnailKey: null,
      },
    });

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "ASSET_REJECTED",
      targetType: "ProductAsset",
      targetId: updated.id,
      metadata: { productId, reason: dto.reason },
    });

    return toAdminAssetDto(updated);
  }

  async setPrimaryElevation(
    productId: string,
    assetId: string,
    actor: AuthenticatedUser,
  ) {
    const asset = await this.findAssetOrThrow(productId, assetId);

    if (asset.category !== AssetCategory.EXTERIOR_3D) {
      throw new BadRequestException(
        "Only EXTERIOR_3D assets can be selected as the primary elevation",
      );
    }

    if (asset.uploadStatus !== AssetUploadStatus.READY) {
      throw new BadRequestException(
        "Primary elevation asset must be READY before selection",
      );
    }

    const updated = await this.prisma.client.$transaction(
      async (tx) => {
        await tx.productAsset.updateMany({
          where: { productId, isPrimaryElevation: true },
          data: { isPrimaryElevation: false },
        });
        return tx.productAsset.update({
          where: { id: asset.id },
          data: {
            isPrimaryElevation: true,
            visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
            isApprovedForPublic: true,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );

    if (!updated.publicPreviewKey) {
      await this.assetQueue.enqueueVerifyAndProcess({
        assetId: updated.id,
        productId,
        privateStorageKey: updated.privateStorageKey,
      });
    }

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "ASSET_PRIMARY_ELEVATION_SET",
      targetType: "ProductAsset",
      targetId: updated.id,
      metadata: { productId },
    });

    return toAdminAssetDto(updated);
  }

  async reorderAssets(
    productId: string,
    dto: ReorderAssetsDto,
    actor: AuthenticatedUser,
  ) {
    await this.ensureProductExists(productId);

    await this.prisma.client.$transaction(
      dto.items.map((item) =>
        this.prisma.client.productAsset.updateMany({
          where: { id: item.assetId, productId },
          data: { displayOrder: item.displayOrder },
        }),
      ),
    );

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "ASSETS_REORDERED",
      targetType: "Product",
      targetId: productId,
      metadata: { count: dto.items.length },
    });

    return this.listAssets(productId);
  }

  async deleteAsset(
    productId: string,
    assetId: string,
    actor: AuthenticatedUser,
  ) {
    const asset = await this.findAssetOrThrow(productId, assetId);

    if (asset.isPrimaryElevation) {
      const product = await this.prisma.client.product.findUnique({
        where: { id: productId },
        select: { status: true },
      });
      if (product?.status === "PUBLISHED") {
        throw new BadRequestException(
          "Cannot delete the primary elevation of a published product; select another primary elevation first",
        );
      }
    }

    const [downloadCount, paidOrderItemCount] = await Promise.all([
      this.prisma.client.downloadLog.count({ where: { assetId: asset.id } }),
      this.prisma.client.orderItem.count({
        where: {
          productId,
          order: { status: "PAID" },
        },
      }),
    ]);
    if (downloadCount > 0) {
      throw new BadRequestException(
        "Cannot delete asset with existing download history; reject or archive instead",
      );
    }
    if (
      paidOrderItemCount > 0 &&
      asset.visibilityPolicy !== AssetVisibilityPolicy.PUBLIC_PREVIEW
    ) {
      throw new BadRequestException(
        "Cannot delete a paid deliverable on a product with completed purchases; reject or archive instead",
      );
    }

    await this.prisma.client.productAsset.delete({
      where: { id: asset.id },
    });

    await this.storage.deleteObject("private", asset.privateStorageKey);
    if (asset.publicPreviewKey) {
      await this.storage.deleteObject("public", asset.publicPreviewKey);
    }
    if (asset.lockedThumbnailKey) {
      await this.storage.deleteObject("public", asset.lockedThumbnailKey);
    }

    await this.audit.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "ASSET_DELETED",
      targetType: "ProductAsset",
      targetId: asset.id,
      metadata: { productId },
    });

    return { deleted: true, assetId: asset.id };
  }
}
