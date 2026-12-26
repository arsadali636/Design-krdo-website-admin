import { ForbiddenException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  AssetCategory,
  AssetUploadStatus,
  AssetVisibilityPolicy,
  ProductStatus,
} from "@designkardo/db";
import type {
  AuthenticatedUser,
  StorageProvider,
} from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import { describe, expect, it, vi } from "vitest";
import { AssetsService, toAdminAssetDto } from "../assets/assets.service";
import { AuditService } from "../audit/audit.service";
import { DownloadRateLimiterService } from "../downloads/download-rate-limiter.service";
import { DownloadsService } from "../downloads/downloads.service";
import { EntitlementsService } from "../entitlements/entitlements.service";
import { PrismaService } from "../prisma/prisma.module";
import { AssetQueueService } from "../queue/queue.module";
import { CatalogService } from "./catalog.service";

const ADMIN_ACTOR: AuthenticatedUser = {
  userId: "admin-1",
  email: "admin@designkardo.com",
  name: "Admin",
  role: "ADMIN",
  permissions: [
    "catalog:read",
    "catalog:write",
    "catalog:publish",
    "assets:upload",
    "assets:manage",
    "assets:approve_public",
  ],
  sessionId: "sess-admin",
};

function createConfig() {
  const map: Record<string, unknown> = {
    STORAGE_PUBLIC_CDN_URL: "https://cdn.designkardo.com",
    NODE_ENV: "development",
    ENABLE_DEV_ENTITLEMENT_BYPASS: false,
  };
  return { get: (k: string) => map[k] } as unknown as ConfigService<AppEnv, true>;
}

describe("Product Lifecycle & Serialization Security (Step 7.1)", () => {
  it("serializes BigInt fileSizeBytes to string and strips privateStorageKey in toAdminAssetDto", () => {
    const dto = toAdminAssetDto({
      id: "asset-1",
      productId: "prod-1",
      category: AssetCategory.FLOOR_PLAN,
      title: "Floor Plan",
      description: null,
      displayOrder: 1,
      visibilityPolicy: AssetVisibilityPolicy.PURCHASE_ONLY,
      uploadStatus: AssetUploadStatus.READY,
      isApprovedForPublic: false,
      isPrimaryElevation: false,
      originalFileName: "plan.pdf",
      mimeType: "application/pdf",
      fileExtension: "pdf",
      fileSizeBytes: BigInt(1_500_000),
      checksumSha256: "a".repeat(64),
      publicPreviewKey: null,
      lockedThumbnailKey: null,
      rejectionReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const json = JSON.stringify(dto);
    expect(json).toContain('"fileSizeBytes":"1500000"');
    expect(json).not.toContain("privateStorageKey");
  });

  it("enforces full lifecycle: DRAFT -> approved READY primary elevation -> PUBLISHED -> private downloads blocked without entitlement", async () => {
    const assets: Array<Record<string, unknown>> = [
      {
        id: "elev-1",
        productId: "prod-1",
        category: AssetCategory.EXTERIOR_3D,
        title: "Front 3D Elevation",
        description: null,
        displayOrder: 1,
        visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
        uploadStatus: AssetUploadStatus.READY,
        isApprovedForPublic: true,
        isPrimaryElevation: true,
        originalFileName: "front.png",
        mimeType: "image/png",
        fileExtension: "png",
        fileSizeBytes: BigInt(2_000_000),
        checksumSha256: "b".repeat(64),
        privateStorageKey: "products/prod-1/originals/elev-1.png",
        publicPreviewKey: "products/prod-1/previews/elev-1.webp",
        lockedThumbnailKey: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "pdf-1",
        productId: "prod-1",
        category: AssetCategory.FLOOR_PLAN,
        title: "Ground Floor Plan",
        description: null,
        displayOrder: 2,
        visibilityPolicy: AssetVisibilityPolicy.LOCKED_WITH_PREVIEW,
        uploadStatus: AssetUploadStatus.READY,
        isApprovedForPublic: false,
        isPrimaryElevation: false,
        originalFileName: "gf.pdf",
        mimeType: "application/pdf",
        fileExtension: "pdf",
        fileSizeBytes: BigInt(1_200_000),
        checksumSha256: "c".repeat(64),
        privateStorageKey: "products/prod-1/originals/pdf-1.pdf",
        publicPreviewKey: null,
        lockedThumbnailKey: "products/prod-1/locked-thumbs/pdf-1.webp",
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "dwg-1",
        productId: "prod-1",
        category: AssetCategory.DWG_FILE,
        title: "CAD Working Set",
        description: null,
        displayOrder: 3,
        visibilityPolicy: AssetVisibilityPolicy.PURCHASE_ONLY,
        uploadStatus: AssetUploadStatus.READY,
        isApprovedForPublic: false,
        isPrimaryElevation: false,
        originalFileName: "working.dwg",
        mimeType: "application/acad",
        fileExtension: "dwg",
        fileSizeBytes: BigInt(4_500_000),
        checksumSha256: "d".repeat(64),
        privateStorageKey: "products/prod-1/originals/dwg-1.dwg",
        publicPreviewKey: null,
        lockedThumbnailKey: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    const productRecord = {
      id: "prod-1",
      categoryId: null,
      slug: "30x40-lifecycle-villa",
      title: "30x40 Lifecycle Villa",
      shortSummary: "Complete package",
      description: "Detailed architectural package",
      pricePaise: 499900,
      currency: "INR",
      status: ProductStatus.DRAFT,
      plotWidthFt: 30,
      plotLengthFt: 40,
      plotAreaSqFt: 1200,
      builtUpAreaSqFt: 2100,
      floors: 2,
      bedrooms: 4,
      bathrooms: 4,
      facing: "East",
      vastuCompliant: true,
      architecturalStyle: "Modern",
      inventoryCount: null,
      publishedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      category: null,
      faqs: [],
      assets,
    };

    const txClient = {
      product: {
        findUnique: vi.fn().mockResolvedValue(productRecord),
        findFirst: vi.fn().mockImplementation(async () => ({
          ...productRecord,
          status: ProductStatus.PUBLISHED,
        })),
        findMany: vi.fn().mockResolvedValue([]),
        update: vi.fn().mockImplementation(async ({ data }) => ({
          ...productRecord,
          ...data,
        })),
      },
      entitlement: { findFirst: vi.fn().mockResolvedValue(null) },
    };

    const prismaMock = {
      client: {
        ...txClient,
        $transaction: vi.fn(async (cb: (tx: typeof txClient) => unknown) =>
          cb(txClient),
        ),
      },
    } as unknown as PrismaService;

    const catalogService = new CatalogService(
      prismaMock,
      createConfig(),
      { record: vi.fn() } as unknown as AuditService,
    );

    // Draft preview is sanitized
    const draftPreview = await catalogService.getAdminDraftPreview("prod-1");
    expect(JSON.stringify(draftPreview)).not.toContain("privateStorageKey");
    expect(JSON.stringify(draftPreview)).not.toContain("originals/");
    expect(draftPreview.publicGallery).toHaveLength(1);
    expect(draftPreview.deliverableCategories).toHaveLength(3);

    // Publish succeeds when primary elevation & public previews are READY & approved
    const published = await catalogService.publishProduct("prod-1", ADMIN_ACTOR);
    expect(published.status).toBe(ProductStatus.PUBLISHED);

    // Public detail hides private keys
    const publicDetail = await catalogService.getPublishedProductBySlug(
      "30x40-lifecycle-villa",
    );
    expect(JSON.stringify(publicDetail)).not.toContain("originals/");

    // Customer without entitlement cannot download PDF or DWG
    const entitlementsService = new EntitlementsService(prismaMock, createConfig());
    const downloadsService = new DownloadsService(
      prismaMock,
      entitlementsService,
      {} as StorageProvider,
      { assertWithinLimit: vi.fn().mockResolvedValue(undefined) } as unknown as DownloadRateLimiterService,
      createConfig(),
    );

    await expect(
      downloadsService.generateAuthorizedDownload("cust-1", "prod-1", "pdf-1", {}),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      downloadsService.generateAuthorizedDownload("cust-1", "prod-1", "dwg-1", {}),
    ).rejects.toThrow(ForbiddenException);
  });
});
