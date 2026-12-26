import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  AssetCategory,
  AssetUploadStatus,
  EntitlementStatus,
  Prisma,
} from "@designkardo/db";
import type {
  AuthenticatedUser,
  StorageProvider,
} from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import type Redis from "ioredis";
import { describe, expect, it, vi } from "vitest";
import { EntitlementsService } from "../entitlements/entitlements.service";
import { PrismaService } from "../prisma/prisma.module";
import { DownloadRateLimiterService } from "./download-rate-limiter.service";
import { DownloadsService } from "./downloads.service";

const ADMIN_ACTOR: AuthenticatedUser = {
  userId: "admin-1",
  email: "admin@designkardo.com",
  name: "Admin",
  role: "ADMIN",
  permissions: ["dev:entitlement:grant", "entitlements:revoke"],
  sessionId: "sess-admin",
};

function createConfig(overrides: Record<string, unknown> = {}) {
  const map: Record<string, unknown> = {
    NODE_ENV: "development",
    ENABLE_DEV_ENTITLEMENT_BYPASS: true,
    STORAGE_PUBLIC_CDN_URL: "https://cdn.designkardo.com",
    ...overrides,
  };
  return { get: (k: string) => map[k] } as unknown as ConfigService<AppEnv, true>;
}

function createRateLimiterMock() {
  const redis = {
    incr: vi.fn().mockResolvedValue(1),
    expire: vi.fn().mockResolvedValue(1),
  } as unknown as Redis;
  return new DownloadRateLimiterService(createConfig(), redis);
}

describe("Entitlements & Secure Downloads Security", () => {
  it("blocks Customer A from downloading Customer B's purchased files", async () => {
    const entitlementsMock = {
      getActiveEntitlement: vi.fn(async (userId: string) =>
        userId === "cust-b"
          ? { id: "ent-b", userId: "cust-b", productId: "prod-1", status: EntitlementStatus.ACTIVE }
          : null,
      ),
    } as unknown as EntitlementsService;

    const service = new DownloadsService(
      {} as PrismaService,
      entitlementsMock,
      {} as StorageProvider,
      createRateLimiterMock(),
      createConfig(),
    );

    await expect(
      service.generateAuthorizedDownload("cust-a", "prod-1", "asset-1", {}),
    ).rejects.toThrow(ForbiddenException);
  });

  it("blocks downloads when entitlement is revoked or expired", async () => {
    // getActiveEntitlement filters status=ACTIVE and expiresAt > now -> returns null
    const prismaMock = {
      client: {
        entitlement: { findFirst: vi.fn().mockResolvedValue(null) },
      },
    } as unknown as PrismaService;
    const entitlements = new EntitlementsService(prismaMock, createConfig());

    const service = new DownloadsService(
      prismaMock,
      entitlements,
      {} as StorageProvider,
      createRateLimiterMock(),
      createConfig(),
    );

    await expect(
      service.generateAuthorizedDownload("cust-1", "prod-1", "asset-1", {}),
    ).rejects.toThrow(ForbiddenException);
  });

  it("prevents downloading an asset belonging to another product", async () => {
    const entitlementsMock = {
      getActiveEntitlement: vi.fn().mockResolvedValue({
        id: "ent-1",
        userId: "cust-1",
        productId: "prod-1",
        status: EntitlementStatus.ACTIVE,
      }),
    } as unknown as EntitlementsService;

    const prismaMock = {
      client: {
        productAsset: {
          // findFirst({ where: { id: assetId, productId: "prod-1" } }) returns null
          findFirst: vi.fn().mockResolvedValue(null),
        },
      },
    } as unknown as PrismaService;

    const service = new DownloadsService(
      prismaMock,
      entitlementsMock,
      {} as StorageProvider,
      createRateLimiterMock(),
      createConfig(),
    );

    await expect(
      service.generateAuthorizedDownload("cust-1", "prod-1", "asset-from-prod-2", {}),
    ).rejects.toThrow(NotFoundException);
  });

  it("blocks downloading non-READY assets", async () => {
    const entitlementsMock = {
      getActiveEntitlement: vi.fn().mockResolvedValue({
        id: "ent-1",
        userId: "cust-1",
        productId: "prod-1",
        status: EntitlementStatus.ACTIVE,
      }),
    } as unknown as EntitlementsService;

    const prismaMock = {
      client: {
        productAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: "asset-1",
            productId: "prod-1",
            uploadStatus: AssetUploadStatus.PROCESSING,
            privateStorageKey: "SECRET_KEY",
          }),
        },
      },
    } as unknown as PrismaService;

    const service = new DownloadsService(
      prismaMock,
      entitlementsMock,
      {} as StorageProvider,
      createRateLimiterMock(),
      createConfig(),
    );

    await expect(
      service.generateAuthorizedDownload("cust-1", "prod-1", "asset-1", {}),
    ).rejects.toThrow(BadRequestException);
  });

  it("records DownloadLog, returns 60s signed URL, and never leaks privateStorageKey", async () => {
    const entitlementsMock = {
      getActiveEntitlement: vi.fn().mockResolvedValue({
        id: "ent-1",
        userId: "cust-1",
        productId: "prod-1",
        status: EntitlementStatus.ACTIVE,
        grantedAt: new Date(),
        expiresAt: null,
      }),
    } as unknown as EntitlementsService;

    const downloadLogCreateMock = vi.fn().mockResolvedValue({});
    const prismaMock = {
      client: {
        product: {
          findUnique: vi.fn().mockResolvedValue({
            id: "prod-1",
            slug: "villa",
            title: "Villa",
            shortSummary: "Summary",
            assets: [
              {
                id: "asset-1",
                category: AssetCategory.FLOOR_PLAN,
                title: "Ground Floor Plan",
                description: null,
                displayOrder: 1,
                originalFileName: "gf-plan.pdf",
                fileExtension: "pdf",
                mimeType: "application/pdf",
                fileSizeBytes: BigInt(102400),
                uploadStatus: AssetUploadStatus.READY,
                privateStorageKey: "SECRET_PRIVATE_KEY_NEVER_EXPOSE",
              },
            ],
          }),
        },
        productAsset: {
          findFirst: vi.fn().mockResolvedValue({
            id: "asset-1",
            productId: "prod-1",
            originalFileName: "gf-plan.pdf",
            uploadStatus: AssetUploadStatus.READY,
            privateStorageKey: "SECRET_PRIVATE_KEY_NEVER_EXPOSE",
          }),
        },
        downloadLog: { create: downloadLogCreateMock },
      },
    } as unknown as PrismaService;

    const storageMock = {
      getPresignedDownloadUrl: vi.fn().mockResolvedValue({
        url: "https://r2.private.signed/gf-plan.pdf?X-Amz-Expires=60",
        expiresAt: new Date(Date.now() + 60000).toISOString(),
      }),
    } as unknown as StorageProvider;

    const service = new DownloadsService(
      prismaMock,
      entitlementsMock,
      storageMock,
      createRateLimiterMock(),
      createConfig(),
    );

    const library = await service.getPurchasedProductLibrary("cust-1", "prod-1");
    expect(JSON.stringify(library)).not.toContain("SECRET_PRIVATE_KEY");
    expect(JSON.stringify(library)).not.toContain("privateStorageKey");

    const signed = await service.generateAuthorizedDownload(
      "cust-1",
      "prod-1",
      "asset-1",
      { ipAddress: "127.0.0.1", userAgent: "vitest" },
    );

    expect(JSON.stringify(signed)).not.toContain("SECRET_PRIVATE_KEY");
    expect(signed.downloadUrl).toContain("X-Amz-Expires=60");
    expect(storageMock.getPresignedDownloadUrl).toHaveBeenCalledWith(
      expect.objectContaining({ expiresInSeconds: 60, bucketType: "private" }),
    );
    expect(downloadLogCreateMock).toHaveBeenCalledTimes(1);
  });

  it("disables dev entitlement grant in production or when bypass flag is false", async () => {
    const prodService = new EntitlementsService(
      {} as PrismaService,
      createConfig({ NODE_ENV: "production", ENABLE_DEV_ENTITLEMENT_BYPASS: true }),
    );
    await expect(
      prodService.grantDevEntitlement({ userId: "u1", productId: "p1" }, ADMIN_ACTOR),
    ).rejects.toThrow(ForbiddenException);

    const disabledFlagService = new EntitlementsService(
      {} as PrismaService,
      createConfig({ NODE_ENV: "development", ENABLE_DEV_ENTITLEMENT_BYPASS: false }),
    );
    await expect(
      disabledFlagService.grantDevEntitlement({ userId: "u1", productId: "p1" }, ADMIN_ACTOR),
    ).rejects.toThrow(ForbiddenException);
  });

  it("maps concurrent duplicate ACTIVE entitlement P2002 error to ConflictException", async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
      code: "P2002",
      clientVersion: "6.19.3",
    });

    const prismaMock = {
      client: {
        user: { findUnique: vi.fn().mockResolvedValue({ id: "u1", isActive: true }) },
        product: { findUnique: vi.fn().mockResolvedValue({ id: "p1" }) },
        $transaction: vi.fn().mockRejectedValue(p2002),
      },
    } as unknown as PrismaService;

    const service = new EntitlementsService(prismaMock, createConfig());
    await expect(
      service.grantDevEntitlement({ userId: "u1", productId: "p1" }, ADMIN_ACTOR),
    ).rejects.toThrow(ConflictException);
  });
});
