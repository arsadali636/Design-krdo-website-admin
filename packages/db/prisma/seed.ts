import {
  AssetCategory,
  AssetUploadStatus,
  AssetVisibilityPolicy,
  ProductStatus,
  UserRole,
} from "@prisma/client";
import { prisma, disconnectPrisma } from "../src/client.js";

const CUSTOMER_PERMISSIONS = [
  "catalog:read",
  "orders:create",
  "purchases:read",
  "downloads:execute",
] as const;

const ADMIN_PERMISSIONS = [
  "catalog:read",
  "admin:catalog:read",
  "catalog:write",
  "catalog:publish",
  "assets:upload",
  "assets:manage",
  "assets:approve_public",
  "orders:read",
  "audit:read",
  "entitlements:revoke",
  "dev:entitlement:grant",
] as const;

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Refusing to run development seed script in NODE_ENV=production.",
    );
  }

  // 1. Seed RolePermissions
  for (const permission of CUSTOMER_PERMISSIONS) {
    await prisma.rolePermission.upsert({
      where: {
        role_permission: { role: UserRole.CUSTOMER, permission },
      },
      update: {},
      create: { role: UserRole.CUSTOMER, permission },
    });
  }

  for (const permission of ADMIN_PERMISSIONS) {
    await prisma.rolePermission.upsert({
      where: {
        role_permission: { role: UserRole.ADMIN, permission },
      },
      update: {},
      create: { role: UserRole.ADMIN, permission },
    });
  }

  // 2. Seed one development test customer (no paid entitlements)
  const devCustomer = await prisma.user.upsert({
    where: { email: "dev-customer@designkardo.local" },
    update: {},
    create: {
      email: "dev-customer@designkardo.local",
      name: "[DEV] Test Customer",
      // Placeholder hash for dev seed only; real auth hashing is implemented in Step 4.
      passwordHash: "DEV_SEED_PLACEHOLDER_HASH_DO_NOT_USE_IN_PROD",
      role: UserRole.CUSTOMER,
      isActive: true,
    },
  });

  // 3. Seed one development test admin
  const devAdmin = await prisma.user.upsert({
    where: { email: "dev-admin@designkardo.local" },
    update: {},
    create: {
      email: "dev-admin@designkardo.local",
      name: "[DEV] Test Admin",
      passwordHash: "DEV_SEED_PLACEHOLDER_HASH_DO_NOT_USE_IN_PROD",
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  // 4. Seed one ProductCategory
  const category = await prisma.productCategory.upsert({
    where: { slug: "modern-residential" },
    update: {},
    create: {
      slug: "modern-residential",
      name: "Modern Residential",
      description: "[DEV] Contemporary Indian residential architectural packages",
      displayOrder: 1,
      isActive: true,
    },
  });

  // 5. Seed one DRAFT architectural product
  const draftProduct = await prisma.product.upsert({
    where: { slug: "dev-30x40-modern-duplex-villa" },
    update: {},
    create: {
      categoryId: category.id,
      slug: "dev-30x40-modern-duplex-villa",
      title: "[DEV] 30x40 Modern Duplex Villa Package",
      shortSummary:
        "[DEV] Complete architectural, structural, electrical, and working drawing package for a 30x40 ft plot.",
      description:
        "Development seed architectural product demonstrating multi-category public previews and locked deliverables.",
      pricePaise: 499900, // ₹4,999.00
      currency: "INR",
      status: ProductStatus.DRAFT,
      plotWidthFt: 30,
      plotLengthFt: 40,
      plotAreaSqFt: 1200,
      builtUpAreaSqFt: 2150,
      floors: 2,
      bedrooms: 4,
      bathrooms: 4,
      facing: "East",
      vastuCompliant: true,
      architecturalStyle: "Contemporary Indian",
    },
  });

  // 6. Seed multiple sample ProductAsset metadata records (no real binaries)
  const existingAssetsCount = await prisma.productAsset.count({
    where: { productId: draftProduct.id },
  });

  if (existingAssetsCount === 0) {
    await prisma.productAsset.createMany({
      data: [
        {
          productId: draftProduct.id,
          category: AssetCategory.EXTERIOR_3D,
          title: "[DEV] Front 3D Exterior Elevation (Daylight)",
          displayOrder: 1,
          visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
          uploadStatus: AssetUploadStatus.READY,
          isApprovedForPublic: true,
          isPrimaryElevation: true,
          originalFileName: "front-elevation-day.png",
          mimeType: "image/png",
          fileExtension: "png",
          fileSizeBytes: BigInt(4_250_000),
          privateStorageKey: `dev/${draftProduct.id}/private/front-elevation-day.png`,
          publicPreviewKey: `dev/${draftProduct.id}/public/front-elevation-day.webp`,
          uploadedByUserId: devAdmin.id,
          verifiedAt: new Date(),
        },
        {
          productId: draftProduct.id,
          category: AssetCategory.EXTERIOR_3D,
          title: "[DEV] Corner Night 3D Exterior Elevation",
          displayOrder: 2,
          visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
          uploadStatus: AssetUploadStatus.READY,
          isApprovedForPublic: true,
          isPrimaryElevation: false,
          originalFileName: "corner-elevation-night.png",
          mimeType: "image/png",
          fileExtension: "png",
          fileSizeBytes: BigInt(3_900_000),
          privateStorageKey: `dev/${draftProduct.id}/private/corner-elevation-night.png`,
          publicPreviewKey: `dev/${draftProduct.id}/public/corner-elevation-night.webp`,
          uploadedByUserId: devAdmin.id,
          verifiedAt: new Date(),
        },
        {
          productId: draftProduct.id,
          category: AssetCategory.INTERIOR_3D,
          title: "[DEV] Double-Height Living Room Render",
          displayOrder: 3,
          visibilityPolicy: AssetVisibilityPolicy.PUBLIC_PREVIEW,
          uploadStatus: AssetUploadStatus.READY,
          isApprovedForPublic: true,
          isPrimaryElevation: false,
          originalFileName: "living-room-3d.png",
          mimeType: "image/png",
          fileExtension: "png",
          fileSizeBytes: BigInt(3_400_000),
          privateStorageKey: `dev/${draftProduct.id}/private/living-room-3d.png`,
          publicPreviewKey: `dev/${draftProduct.id}/public/living-room-3d.webp`,
          uploadedByUserId: devAdmin.id,
          verifiedAt: new Date(),
        },
        {
          productId: draftProduct.id,
          category: AssetCategory.FLOOR_PLAN,
          title: "[DEV] Ground Floor Architectural Plan",
          displayOrder: 4,
          visibilityPolicy: AssetVisibilityPolicy.LOCKED_WITH_PREVIEW,
          uploadStatus: AssetUploadStatus.READY,
          isApprovedForPublic: false,
          isPrimaryElevation: false,
          originalFileName: "ground-floor-plan.pdf",
          mimeType: "application/pdf",
          fileExtension: "pdf",
          fileSizeBytes: BigInt(1_850_000),
          privateStorageKey: `dev/${draftProduct.id}/private/ground-floor-plan.pdf`,
          lockedThumbnailKey: `dev/${draftProduct.id}/public/ground-floor-plan-watermarked.webp`,
          uploadedByUserId: devAdmin.id,
          verifiedAt: new Date(),
        },
        {
          productId: draftProduct.id,
          category: AssetCategory.FLOOR_PLAN,
          title: "[DEV] First Floor Architectural Plan",
          displayOrder: 5,
          visibilityPolicy: AssetVisibilityPolicy.PURCHASE_ONLY,
          uploadStatus: AssetUploadStatus.READY,
          isApprovedForPublic: false,
          isPrimaryElevation: false,
          originalFileName: "first-floor-plan.pdf",
          mimeType: "application/pdf",
          fileExtension: "pdf",
          fileSizeBytes: BigInt(1_720_000),
          privateStorageKey: `dev/${draftProduct.id}/private/first-floor-plan.pdf`,
          uploadedByUserId: devAdmin.id,
          verifiedAt: new Date(),
        },
        {
          productId: draftProduct.id,
          category: AssetCategory.ELECTRICAL_LAYOUT,
          title: "[DEV] Complete Electrical & Lighting Layout",
          displayOrder: 6,
          visibilityPolicy: AssetVisibilityPolicy.PURCHASE_ONLY,
          uploadStatus: AssetUploadStatus.READY,
          isApprovedForPublic: false,
          isPrimaryElevation: false,
          originalFileName: "electrical-layout.pdf",
          mimeType: "application/pdf",
          fileExtension: "pdf",
          fileSizeBytes: BigInt(2_100_000),
          privateStorageKey: `dev/${draftProduct.id}/private/electrical-layout.pdf`,
          uploadedByUserId: devAdmin.id,
          verifiedAt: new Date(),
        },
        {
          productId: draftProduct.id,
          category: AssetCategory.STRUCTURAL_DRAWING,
          title: "[DEV] Column, Beam & Foundation Structural Set",
          displayOrder: 7,
          visibilityPolicy: AssetVisibilityPolicy.PURCHASE_ONLY,
          uploadStatus: AssetUploadStatus.READY,
          isApprovedForPublic: false,
          isPrimaryElevation: false,
          originalFileName: "structural-drawings.dwg",
          mimeType: "application/acad",
          fileExtension: "dwg",
          fileSizeBytes: BigInt(5_600_000),
          privateStorageKey: `dev/${draftProduct.id}/private/structural-drawings.dwg`,
          uploadedByUserId: devAdmin.id,
          verifiedAt: new Date(),
        },
      ],
    });
  }

  console.log("[DEV SEED] Seeded:", {
    devCustomerId: devCustomer.id,
    devAdminId: devAdmin.id,
    categoryId: category.id,
    draftProductId: draftProduct.id,
  });
}

main()
  .catch((error) => {
    console.error("[DEV SEED] Failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
