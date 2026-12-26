import { BadRequestException, ConflictException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  AssetCategory,
  AssetUploadStatus,
  AssetVisibilityPolicy,
  ProductStatus,
} from "@designkardo/db";
import type { AuthenticatedUser } from "@designkardo/shared-types";
import type { AppEnv } from "@designkardo/validation";
import { describe, expect, it, vi } from "vitest";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.module";
import { CatalogSanitizer, type ProductWithRelations } from "./catalog.sanitizer";
import { CatalogService } from "./catalog.service";

const ADMIN_ACTOR: AuthenticatedUser = {
  userId: "admin-1",
  email: "admin@designkardo.com",
  name: "Admin",
  role: "ADMIN",
  permissions: ["catalog:read", "catalog:write", "catalog:publish"],
  sessionId: "sess-1",
};

function createConfigMock() {
  return {
    get: (key: string) =>
      key === "STORAGE_PUBLIC_CDN_URL"
        ? "https://cdn.designkardo.com"
        : undefined,
  } as unknown as ConfigService<AppEnv, true>;
}

describe("CatalogSanitizer & CatalogService", () => {
  it("never leaks privateStorageKey, non-READY assets, or unapproved previews", () => {
    const product = {
      id: "prod-1",
      categoryId: null,
      slug: "30x40-villa",
      title: "30x40 Modern Villa",
      shortSummary: "Summary",
      description: "Full description",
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
      architecturalStyle: "Contemporary",
      inventoryCount: null,
      publishedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      category: { id: "cat-1", slug: "modern", name: "Modern" },
      faqs: [],
      assets: [
        {
          id: "a1",
          productId: "prod-1",
          category: AssetCategory.EXTERIOR_3D,
          title: "Primary Elevation",
          description: null,
          displayOrder: 1,
          visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
          uploadStatus: AssetUploadStatus.READY,
          isApprovedForPublic: true,
          isPrimaryElevation: true,
          originalFileName: "elev1.png",
          mimeType: "image/png",
          fileExtension: "png",
          fileSizeBytes: BigInt(1000),
          checksumSha256: "abc",
          privateStorageKey: "SECRET_PRIVATE_KEY_1",
          publicPreviewKey: "products/prod-1/previews/a1.webp",
          lockedThumbnailKey: null,
          rejectionReason: null,
          uploadedByUserId: "admin-1",
          verifiedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: "a2",
          productId: "prod-1",
          category: AssetCategory.EXTERIOR_3D,
          title: "Unapproved Elevation",
          description: null,
          displayOrder: 2,
          visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
          uploadStatus: AssetUploadStatus.READY,
          isApprovedForPublic: false,
          isPrimaryElevation: false,
          originalFileName: "elev2.png",
          mimeType: "image/png",
          fileExtension: "png",
          fileSizeBytes: BigInt(1000),
          checksumSha256: "def",
          privateStorageKey: "SECRET_PRIVATE_KEY_2",
          publicPreviewKey: "products/prod-1/previews/a2.webp",
          lockedThumbnailKey: null,
          rejectionReason: null,
          uploadedByUserId: "admin-1",
          verifiedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: "a3",
          productId: "prod-1",
          category: AssetCategory.FLOOR_PLAN,
          title: "Ground Floor Plan",
          description: null,
          displayOrder: 3,
          visibilityPolicy: AssetVisibilityPolicy.LOCKED_WITH_PREVIEW,
          uploadStatus: AssetUploadStatus.READY,
          isApprovedForPublic: false,
          isPrimaryElevation: false,
          originalFileName: "gf.pdf",
          mimeType: "application/pdf",
          fileExtension: "pdf",
          fileSizeBytes: BigInt(2000),
          checksumSha256: "ghi",
          privateStorageKey: "SECRET_PRIVATE_KEY_3",
          publicPreviewKey: null,
          lockedThumbnailKey: "products/prod-1/locked-thumbs/a3.webp",
          rejectionReason: null,
          uploadedByUserId: "admin-1",
          verifiedAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: "a4",
          productId: "prod-1",
          category: AssetCategory.STRUCTURAL_DRAWING,
          title: "Pending Upload Drawing",
          description: null,
          displayOrder: 4,
          visibilityPolicy: AssetVisibilityPolicy.PURCHASE_ONLY,
          uploadStatus: AssetUploadStatus.PENDING_UPLOAD,
          isApprovedForPublic: false,
          isPrimaryElevation: false,
          originalFileName: "struct.dwg",
          mimeType: "application/acad",
          fileExtension: "dwg",
          fileSizeBytes: BigInt(3000),
          checksumSha256: null,
          privateStorageKey: "SECRET_PRIVATE_KEY_4",
          publicPreviewKey: null,
          lockedThumbnailKey: null,
          rejectionReason: null,
          uploadedByUserId: "admin-1",
          verifiedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    } as unknown as ProductWithRelations;

    const detail = CatalogSanitizer.toPublicDetail(
      product,
      [],
      "https://cdn.designkardo.com",
    );
    const serialized = JSON.stringify(detail);

    expect(serialized).not.toContain("SECRET_PRIVATE_KEY");
    expect(serialized).not.toContain("privateStorageKey");
    expect(serialized).not.toContain("Pending Upload Drawing");
    expect(detail.primaryElevationUrl).toBe(
      "https://cdn.designkardo.com/products/prod-1/previews/a1.webp",
    );
    // Only approved a1 is in publicGallery (a2 is unapproved!)
    expect(detail.publicGallery).toHaveLength(1);
    expect(detail.publicGallery[0]?.id).toBe("a1");

    // Multiple assets in EXTERIOR_3D + FLOOR_PLAN group
    expect(detail.deliverableCategories).toHaveLength(2);
    expect(detail.deliverableCategories[1]?.assets[0]?.isLocked).toBe(true);
    expect(detail.deliverableCategories[1]?.assets[0]?.lockedThumbnailUrl).toBe(
      "https://cdn.designkardo.com/products/prod-1/locked-thumbs/a3.webp",
    );
  });

  it("enforces unique slug on product creation", async () => {
    const prismaMock = {
      client: {
        product: {
          findUnique: vi.fn().mockResolvedValue({ id: "existing" }),
        },
      },
    } as unknown as PrismaService;

    const service = new CatalogService(
      prismaMock,
      createConfigMock(),
      { record: vi.fn() } as unknown as AuditService,
    );

    await expect(
      service.createProduct(
        {
          slug: "duplicate-slug",
          title: "Villa",
          shortSummary: "Summary text here",
          description: "Long description text here",
          pricePaise: 100000,
        },
        ADMIN_ACTOR,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it("prevents publishing when primary elevation is missing or unapproved", async () => {
    const productData = {
      id: "prod-1",
      slug: "villa",
      pricePaise: 499900,
      assets: [
        {
          id: "a1",
          isPrimaryElevation: true,
          uploadStatus: AssetUploadStatus.READY,
          visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
          isApprovedForPublic: false,
          publicPreviewKey: null,
        },
      ],
    };

    const prismaMock = {
      client: {
        $transaction: vi.fn(async (cb) =>
          cb({
            product: {
              findUnique: vi.fn().mockResolvedValue(productData),
            },
          }),
        ),
      },
    } as unknown as PrismaService;

    const service = new CatalogService(
      prismaMock,
      createConfigMock(),
      { record: vi.fn() } as unknown as AuditService,
    );

    await expect(service.publishProduct("prod-1", ADMIN_ACTOR)).rejects.toThrow(
      BadRequestException,
    );
  });

  it("filters only PUBLISHED products in public listing and sets DRAFT on unpublish", async () => {
    const findManyMock = vi.fn().mockResolvedValue([]);
    const countMock = vi.fn().mockResolvedValue(0);
    const updateMock = vi.fn().mockResolvedValue({
      id: "prod-1",
      status: ProductStatus.DRAFT,
    });

    const prismaMock = {
      client: {
        product: {
          findMany: findManyMock,
          count: countMock,
          findUnique: vi.fn().mockResolvedValue({ id: "prod-1", slug: "villa" }),
          update: updateMock,
        },
      },
    } as unknown as PrismaService;

    const service = new CatalogService(
      prismaMock,
      createConfigMock(),
      { record: vi.fn() } as unknown as AuditService,
    );

    await service.listPublishedProducts({ page: 1, limit: 12 });
    expect(findManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: ProductStatus.PUBLISHED }),
      }),
    );

    const unpublished = await service.unpublishProduct("prod-1", ADMIN_ACTOR);
    expect(unpublished.status).toBe(ProductStatus.DRAFT);
  });
});
