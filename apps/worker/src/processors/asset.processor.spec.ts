import {
  AssetUploadStatus,
  AssetVisibilityPolicy,
  type PrismaClient,
} from "@designkardo/db";
import { UnrecoverableError } from "bullmq";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { computeSha256 } from "../services/checksum.js";
import type { WorkerStorageClient } from "../services/worker-storage.js";
import { processAssetJob } from "./asset.processor.js";

async function makeTestPng(): Promise<Buffer> {
  return sharp({
    create: {
      width: 800,
      height: 600,
      channels: 3,
      background: { r: 100, g: 120, b: 140 },
    },
  })
    .png()
    .toBuffer();
}

describe("processAssetJob", () => {
  it("rejects and throws UnrecoverableError on SHA-256 checksum mismatch", async () => {
    const png = await makeTestPng();
    const updateMock = vi.fn().mockResolvedValue({});
    const auditMock = vi.fn().mockResolvedValue({});

    const db = {
      productAsset: {
        findUnique: vi.fn().mockResolvedValue({
          id: "asset-1",
          productId: "prod-1",
          fileExtension: "png",
          mimeType: "image/png",
          privateStorageKey: "private/key.png",
          visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
          isApprovedForPublic: true,
          checksumSha256: "0".repeat(64),
        }),
        update: updateMock,
      },
      auditLog: { create: auditMock },
    } as unknown as PrismaClient;

    const storage: WorkerStorageClient = {
      getObjectBuffer: vi.fn().mockResolvedValue(png),
      uploadObject: vi.fn(),
    };

    await expect(
      processAssetJob(
        {
          assetId: "asset-1",
          productId: "prod-1",
          privateStorageKey: "private/key.png",
        },
        { db, storage },
      ),
    ).rejects.toThrow(UnrecoverableError);

    expect(updateMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          uploadStatus: AssetUploadStatus.REJECTED,
          isApprovedForPublic: false,
        }),
      }),
    );
    expect(storage.uploadObject).not.toHaveBeenCalled();
  });

  it("never publishes public previews when isApprovedForPublic is false", async () => {
    const png = await makeTestPng();
    const checksum = computeSha256(png);
    const updateMock = vi.fn().mockResolvedValue({});

    const db = {
      productAsset: {
        findUnique: vi.fn().mockResolvedValue({
          id: "asset-2",
          productId: "prod-1",
          fileExtension: "png",
          mimeType: "image/png",
          privateStorageKey: "private/key.png",
          visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
          isApprovedForPublic: false,
          checksumSha256: checksum,
        }),
        update: updateMock,
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    } as unknown as PrismaClient;

    const storage: WorkerStorageClient = {
      getObjectBuffer: vi.fn().mockResolvedValue(png),
      uploadObject: vi.fn(),
    };

    const res = await processAssetJob(
      {
        assetId: "asset-2",
        productId: "prod-1",
        privateStorageKey: "private/key.png",
      },
      { db, storage },
    );

    expect(res.status).toBe("READY");
    expect(storage.uploadObject).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          uploadStatus: AssetUploadStatus.READY,
          publicPreviewKey: null,
        }),
      }),
    );
  });

  it("generates WebP & AVIF public previews when approved and marks READY", async () => {
    const png = await makeTestPng();
    const checksum = computeSha256(png);
    const updateMock = vi.fn().mockResolvedValue({});
    const uploadMock = vi.fn().mockResolvedValue(undefined);

    const db = {
      productAsset: {
        findUnique: vi.fn().mockResolvedValue({
          id: "asset-3",
          productId: "prod-1",
          fileExtension: "png",
          mimeType: "image/png",
          privateStorageKey: "private/key.png",
          visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
          isApprovedForPublic: true,
          checksumSha256: checksum,
        }),
        update: updateMock,
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    } as unknown as PrismaClient;

    const storage: WorkerStorageClient = {
      getObjectBuffer: vi.fn().mockResolvedValue(png),
      uploadObject: uploadMock,
    };

    const res = await processAssetJob(
      {
        assetId: "asset-3",
        productId: "prod-1",
        privateStorageKey: "private/key.png",
      },
      { db, storage },
    );

    expect(res.status).toBe("READY");
    expect(uploadMock).toHaveBeenCalledTimes(2);
    expect(uploadMock).toHaveBeenCalledWith(
      expect.objectContaining({
        bucketType: "public",
        contentType: "image/webp",
      }),
    );
    expect(uploadMock).toHaveBeenCalledWith(
      expect.objectContaining({
        bucketType: "public",
        contentType: "image/avif",
      }),
    );
  });
});
