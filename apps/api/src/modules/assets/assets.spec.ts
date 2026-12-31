import { BadRequestException } from "@nestjs/common";
import {
  AssetCategory,
  AssetUploadStatus,
  AssetVisibilityPolicy,
} from "@designkardo/db";
import type {
  AuthenticatedUser,
  StorageProvider,
} from "@designkardo/shared-types";
import { describe, expect, it, vi } from "vitest";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.module";
import { AssetQueueService } from "../queue/queue.module";
import { AssetsService } from "./assets.service";

const ADMIN_ACTOR: AuthenticatedUser = {
  userId: "admin-1",
  email: "admin@designkardo.com",
  name: "Admin",
  role: "ADMIN",
  permissions: ["assets:upload", "assets:manage", "assets:approve_public"],
  sessionId: "sess-1",
};

describe("AssetsService", () => {
  it("initiates upload with server-controlled private key and rejects disallowed files", async () => {
    const createAssetMock = vi.fn(async ({ data }) => data);
    const prismaMock = {
      client: {
        product: { findUnique: vi.fn().mockResolvedValue({ id: "prod-1" }) },
        productAsset: { create: createAssetMock },
      },
    } as unknown as PrismaService;

    const storageMock = {
      getPresignedUploadUrl: vi.fn().mockResolvedValue({
        url: "https://minio.local/presigned-put",
        key: "ignored",
        expiresAt: new Date().toISOString(),
      }),
    } as unknown as StorageProvider;

    const service = new AssetsService(
      prismaMock,
      storageMock,
      {} as AssetQueueService,
      { record: vi.fn() } as unknown as AuditService,
    );

    const res = await service.initiateUpload(
      "prod-1",
      {
        category: AssetCategory.FLOOR_PLAN,
        title: "Ground Floor Plan",
        originalFileName: "gf.pdf",
        mimeType: "application/pdf",
        fileExtension: "pdf",
        fileSizeBytes: 102400,
      },
      ADMIN_ACTOR,
    );

    expect(res.uploadUrl).toBe("https://minio.local/presigned-put");
    expect(createAssetMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          uploadStatus: AssetUploadStatus.PENDING_UPLOAD,
          isApprovedForPublic: false,
          privateStorageKey: expect.stringMatching(
            /^products\/prod-1\/originals\/.*\.pdf$/,
          ),
        }),
      }),
    );

    await expect(
      service.initiateUpload(
        "prod-1",
        {
          category: AssetCategory.OTHER,
          title: "Bad Script",
          originalFileName: "evil.exe",
          mimeType: "application/x-msdownload",
          fileExtension: "exe",
          fileSizeBytes: 1024,
        },
        ADMIN_ACTOR,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("verifies object existence on upload completion and enqueues worker job", async () => {
    const completedAsset = {
      id: "asset-1",
      productId: "prod-1",
      fileSizeBytes: BigInt(55000),
      uploadStatus: AssetUploadStatus.UPLOADED_UNVERIFIED,
      privateStorageKey: "products/prod-1/originals/asset-1.png",
    };
    const updateManyMock = vi.fn().mockResolvedValue({ count: 1 });
    const findFirstMock = vi
      .fn()
      .mockResolvedValueOnce({
        id: "asset-1",
        productId: "prod-1",
        fileExtension: "png",
        mimeType: "image/png",
        uploadStatus: AssetUploadStatus.PENDING_UPLOAD,
        privateStorageKey: "products/prod-1/originals/asset-1.png",
      })
      .mockResolvedValueOnce(completedAsset);

    const prismaMock = {
      client: {
        productAsset: {
          findFirst: findFirstMock,
          updateMany: updateManyMock,
        },
      },
    } as unknown as PrismaService;

    const storageMock = {
      getObjectMetadata: vi.fn().mockResolvedValue({
        key: "products/prod-1/originals/asset-1.png",
        bucketType: "private",
        contentLength: 55000,
      }),
    } as unknown as StorageProvider;

    const queueMock = {
      enqueueVerifyAndProcess: vi.fn().mockResolvedValue({ id: "job-1" }),
    } as unknown as AssetQueueService;

    const service = new AssetsService(
      prismaMock,
      storageMock,
      queueMock,
      { record: vi.fn() } as unknown as AuditService,
    );

    const checksum = "a".repeat(64);
    await service.completeUpload(
      "prod-1",
      "asset-1",
      { checksumSha256: checksum },
      ADMIN_ACTOR,
    );

    expect(updateManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: "asset-1",
          uploadStatus: AssetUploadStatus.PENDING_UPLOAD,
        }),
        data: expect.objectContaining({
          uploadStatus: AssetUploadStatus.UPLOADED_UNVERIFIED,
          checksumSha256: checksum,
        }),
      }),
    );
    expect(queueMock.enqueueVerifyAndProcess).toHaveBeenCalledWith(
      expect.objectContaining({
        assetId: "asset-1",
        expectedChecksumSha256: checksum,
      }),
    );
  });

  it("rejects duplicate upload completion and oversized uploaded objects", async () => {
    const prismaMock = {
      client: {
        productAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: "asset-1",
            productId: "prod-1",
            fileExtension: "png",
            mimeType: "image/png",
            uploadStatus: AssetUploadStatus.UPLOADED_UNVERIFIED,
            privateStorageKey: "products/prod-1/originals/asset-1.png",
          }),
        },
      },
    } as unknown as PrismaService;

    const service = new AssetsService(
      prismaMock,
      {} as StorageProvider,
      {} as AssetQueueService,
      { record: vi.fn() } as unknown as AuditService,
    );

    await expect(
      service.completeUpload("prod-1", "asset-1", {}, ADMIN_ACTOR),
    ).rejects.toThrow(BadRequestException);

    const oversizedPrisma = {
      client: {
        productAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: "asset-2",
            productId: "prod-1",
            fileExtension: "png",
            mimeType: "image/png",
            uploadStatus: AssetUploadStatus.PENDING_UPLOAD,
            privateStorageKey: "products/prod-1/originals/asset-2.png",
          }),
        },
      },
    } as unknown as PrismaService;

    const oversizedStorage = {
      getObjectMetadata: vi.fn().mockResolvedValue({
        key: "products/prod-1/originals/asset-2.png",
        bucketType: "private",
        contentLength: 50 * 1024 * 1024, // 50 MB > 25 MB image limit
      }),
    } as unknown as StorageProvider;

    const oversizedService = new AssetsService(
      oversizedPrisma,
      oversizedStorage,
      {} as AssetQueueService,
      { record: vi.fn() } as unknown as AuditService,
    );

    await expect(
      oversizedService.completeUpload("prod-1", "asset-2", {}, ADMIN_ACTOR),
    ).rejects.toThrow(BadRequestException);
  });

  it("refuses deleting an asset that has download or order history without touching storage", async () => {
    const deleteObjectMock = vi.fn();
    const prismaMock = {
      client: {
        productAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: "asset-1",
            productId: "prod-1",
            privateStorageKey: "products/prod-1/originals/asset-1.pdf",
          }),
        },
        downloadLog: { count: vi.fn().mockResolvedValue(2) },
        orderItem: { count: vi.fn().mockResolvedValue(1) },
      },
    } as unknown as PrismaService;

    const service = new AssetsService(
      prismaMock,
      { deleteObject: deleteObjectMock } as unknown as StorageProvider,
      {} as AssetQueueService,
      { record: vi.fn() } as unknown as AuditService,
    );

    await expect(
      service.deleteAsset("prod-1", "asset-1", ADMIN_ACTOR),
    ).rejects.toThrow(BadRequestException);
    expect(deleteObjectMock).not.toHaveBeenCalled();
  });

  it("enforces EXTERIOR_3D and READY rules for primary elevation selection", async () => {
    const prismaMock = {
      client: {
        productAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: "asset-fp",
            productId: "prod-1",
            category: AssetCategory.FLOOR_PLAN,
            uploadStatus: AssetUploadStatus.READY,
          }),
        },
      },
    } as unknown as PrismaService;

    const service = new AssetsService(
      prismaMock,
      {} as StorageProvider,
      {} as AssetQueueService,
      { record: vi.fn() } as unknown as AuditService,
    );

    await expect(
      service.setPrimaryElevation("prod-1", "asset-fp", ADMIN_ACTOR),
    ).rejects.toThrow(BadRequestException);
  });

  it("clears public approval when visibilityPolicy changes away from PUBLIC_PREVIEW", async () => {
    const updateMock = vi.fn(async ({ data }) => ({
      id: "asset-1",
      fileSizeBytes: BigInt(1000),
      ...data,
    }));
    const prismaMock = {
      client: {
        productAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: "asset-1",
            productId: "prod-1",
            visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
            isApprovedForPublic: true,
          }),
          update: updateMock,
        },
      },
    } as unknown as PrismaService;

    const service = new AssetsService(
      prismaMock,
      {} as StorageProvider,
      {} as AssetQueueService,
      { record: vi.fn() } as unknown as AuditService,
    );

    await service.updateAsset(
      "prod-1",
      "asset-1",
      { visibilityPolicy: AssetVisibilityPolicy.PURCHASE_ONLY },
      ADMIN_ACTOR,
    );

    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          visibilityPolicy: AssetVisibilityPolicy.PURCHASE_ONLY,
          isApprovedForPublic: false,
          publicPreviewKey: null,
        }),
      }),
    );
  });

  it("promotes EXTERIOR_3D asset to approved PUBLIC_PREVIEW and enqueues preview generation on setPrimaryElevation", async () => {
    const updateMock = vi.fn(async ({ data }) => ({
      id: "asset-elev-1",
      productId: "prod-1",
      category: AssetCategory.EXTERIOR_3D,
      uploadStatus: AssetUploadStatus.READY,
      privateStorageKey: "products/prod-1/originals/elev.jpg",
      publicPreviewKey: null,
      fileSizeBytes: BigInt(100000),
      ...data,
    }));
    const prismaMock = {
      client: {
        productAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: "asset-elev-1",
            productId: "prod-1",
            category: AssetCategory.EXTERIOR_3D,
            uploadStatus: AssetUploadStatus.READY,
            visibilityPolicy: AssetVisibilityPolicy.PURCHASE_ONLY,
            privateStorageKey: "products/prod-1/originals/elev.jpg",
            publicPreviewKey: null,
          }),
        },
        $transaction: vi.fn(async (cb: any) =>
          cb({
            productAsset: {
              updateMany: vi.fn().mockResolvedValue({ count: 0 }),
              update: updateMock,
            },
          }),
        ),
      },
    } as unknown as PrismaService;

    const enqueueMock = vi.fn().mockResolvedValue(undefined);
    const service = new AssetsService(
      prismaMock,
      {} as StorageProvider,
      { enqueueVerifyAndProcess: enqueueMock } as unknown as AssetQueueService,
      { record: vi.fn() } as unknown as AuditService,
    );

    const res = await service.setPrimaryElevation(
      "prod-1",
      "asset-elev-1",
      ADMIN_ACTOR,
    );

    expect(res.isPrimaryElevation).toBe(true);
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          isPrimaryElevation: true,
          visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
          isApprovedForPublic: true,
        },
      }),
    );
    expect(enqueueMock).toHaveBeenCalledWith({
      assetId: "asset-elev-1",
      productId: "prod-1",
      privateStorageKey: "products/prod-1/originals/elev.jpg",
    });
  });

  it("allows deleting non-primary PUBLIC_PREVIEW assets without download logs even if product has paid orders", async () => {
    const deleteDbMock = vi.fn().mockResolvedValue({ id: "asset-pub-extra" });
    const deleteObjectMock = vi.fn().mockResolvedValue(undefined);
    const prismaMock = {
      client: {
        productAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: "asset-pub-extra",
            productId: "prod-1",
            isPrimaryElevation: false,
            visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
            privateStorageKey: "products/prod-1/originals/extra.jpg",
            publicPreviewKey: "products/prod-1/previews/extra.webp",
            lockedThumbnailKey: null,
          }),
          delete: deleteDbMock,
        },
        downloadLog: { count: vi.fn().mockResolvedValue(0) },
        orderItem: { count: vi.fn().mockResolvedValue(2) },
      },
    } as unknown as PrismaService;

    const service = new AssetsService(
      prismaMock,
      { deleteObject: deleteObjectMock } as unknown as StorageProvider,
      {} as AssetQueueService,
      { record: vi.fn() } as unknown as AuditService,
    );

    const res = await service.deleteAsset(
      "prod-1",
      "asset-pub-extra",
      ADMIN_ACTOR,
    );

    expect(res).toEqual({ deleted: true, assetId: "asset-pub-extra" });
    expect(deleteDbMock).toHaveBeenCalledWith({ where: { id: "asset-pub-extra" } });
    expect(deleteObjectMock).toHaveBeenCalledTimes(2);
  });
});
