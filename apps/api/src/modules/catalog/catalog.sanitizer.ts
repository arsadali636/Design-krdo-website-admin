import {
  AssetCategory,
  AssetUploadStatus,
  AssetVisibilityPolicy,
  type Product,
  type ProductAsset,
  type ProductCategory,
  type ProductFaq,
} from "@designkardo/db";
import type {
  AssetCategoryType,
  PublicAssetPreviewDto,
  PublicDeliverableCategoryGroupDto,
  PublicProductDetailDto,
  PublicProductSummaryDto,
} from "@designkardo/shared-types";

const CATEGORY_DISPLAY_ORDER: Record<AssetCategory, number> = {
  EXTERIOR_3D: 1,
  INTERIOR_3D: 2,
  FLOOR_PLAN: 3,
  FURNITURE_LAYOUT: 4,
  TERRACE_PLAN: 5,
  WORKING_DRAWING: 6,
  ELECTRICAL_LAYOUT: 7,
  RCP: 8,
  STRUCTURAL_DRAWING: 9,
  FOUNDATION_DETAIL: 10,
  PDF_DOCUMENT: 11,
  DWG_FILE: 12,
  OTHER: 13,
};

export type ProductWithRelations = Product & {
  category: Pick<ProductCategory, "id" | "slug" | "name"> | null;
  assets: ProductAsset[];
  faqs?: ProductFaq[];
};

function buildPublicUrl(cdnBaseUrl: string, key: string | null): string | null {
  if (!key) return null;
  const trimmedBase = cdnBaseUrl.replace(/\/+$/, "");
  const trimmedKey = key.replace(/^\/+/, "");
  return `${trimmedBase}/${trimmedKey}`;
}

export class CatalogSanitizer {
  /**
   * Maps a ProductAsset to an allowlisted PublicAssetPreviewDto.
   * NEVER exposes privateStorageKey or non-READY assets.
   */
  static toPublicAsset(
    asset: ProductAsset,
    publicCdnBaseUrl: string,
  ): PublicAssetPreviewDto | null {
    if (asset.uploadStatus !== AssetUploadStatus.READY) {
      return null;
    }

    const isPublicPreview =
      asset.visibilityPolicy === AssetVisibilityPolicy.PUBLIC_PREVIEW &&
      asset.isApprovedForPublic === true &&
      Boolean(asset.publicPreviewKey);

    const isLockedWithPreview =
      asset.visibilityPolicy === AssetVisibilityPolicy.LOCKED_WITH_PREVIEW &&
      Boolean(asset.lockedThumbnailKey);

    return {
      id: asset.id,
      category: asset.category as AssetCategoryType,
      title: asset.title,
      description: asset.description,
      displayOrder: asset.displayOrder,
      visibilityPolicy: asset.visibilityPolicy,
      isPrimaryElevation: asset.isPrimaryElevation,
      fileExtension: asset.fileExtension,
      mimeType: asset.mimeType,
      fileSizeBytes: asset.fileSizeBytes.toString(),
      isLocked: asset.visibilityPolicy !== AssetVisibilityPolicy.PUBLIC_PREVIEW,
      previewUrl: isPublicPreview
        ? buildPublicUrl(publicCdnBaseUrl, asset.publicPreviewKey)
        : null,
      lockedThumbnailUrl: isLockedWithPreview
        ? buildPublicUrl(publicCdnBaseUrl, asset.lockedThumbnailKey)
        : null,
    };
  }

  static toPublicSummary(
    product: ProductWithRelations,
    publicCdnBaseUrl: string,
  ): PublicProductSummaryDto {
    const primaryAsset = product.assets.find(
      (a) =>
        a.isPrimaryElevation &&
        a.uploadStatus === AssetUploadStatus.READY &&
        a.visibilityPolicy === AssetVisibilityPolicy.PUBLIC_PREVIEW &&
        a.isApprovedForPublic &&
        Boolean(a.publicPreviewKey),
    );

    return {
      id: product.id,
      slug: product.slug,
      title: product.title,
      shortSummary: product.shortSummary,
      pricePaise: product.pricePaise,
      currency: product.currency,
      category: product.category
        ? {
            id: product.category.id,
            slug: product.category.slug,
            name: product.category.name,
          }
        : null,
      plotWidthFt: product.plotWidthFt ? Number(product.plotWidthFt) : null,
      plotLengthFt: product.plotLengthFt ? Number(product.plotLengthFt) : null,
      plotAreaSqFt: product.plotAreaSqFt,
      builtUpAreaSqFt: product.builtUpAreaSqFt,
      floors: product.floors,
      bedrooms: product.bedrooms,
      bathrooms: product.bathrooms,
      facing: product.facing,
      vastuCompliant: product.vastuCompliant,
      architecturalStyle: product.architecturalStyle,
      inventoryAvailable:
        product.inventoryCount === null || product.inventoryCount > 0,
      primaryElevationUrl: primaryAsset
        ? buildPublicUrl(publicCdnBaseUrl, primaryAsset.publicPreviewKey)
        : null,
    };
  }

  static toPublicDetail(
    product: ProductWithRelations,
    relatedProducts: ProductWithRelations[],
    publicCdnBaseUrl: string,
  ): PublicProductDetailDto {
    const summary = CatalogSanitizer.toPublicSummary(product, publicCdnBaseUrl);

    const readyAssets = [...product.assets]
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .map((a) => CatalogSanitizer.toPublicAsset(a, publicCdnBaseUrl))
      .filter((a): a is PublicAssetPreviewDto => a !== null);

    const publicGallery = readyAssets.filter(
      (a) =>
        a.visibilityPolicy === AssetVisibilityPolicy.PUBLIC_PREVIEW &&
        a.previewUrl !== null,
    );

    // Group all READY assets by category for the deliverable manifest
    const groupedMap = new Map<AssetCategory, PublicAssetPreviewDto[]>();
    for (const asset of readyAssets) {
      const cat = asset.category as AssetCategory;
      const list = groupedMap.get(cat) ?? [];
      list.push(asset);
      groupedMap.set(cat, list);
    }

    const deliverableCategories: PublicDeliverableCategoryGroupDto[] = Array.from(
      groupedMap.entries(),
    )
      .map(([category, assets]) => ({
        category: category as AssetCategoryType,
        displayOrder: CATEGORY_DISPLAY_ORDER[category] ?? 99,
        assets,
      }))
      .sort((a, b) => a.displayOrder - b.displayOrder);

    return {
      ...summary,
      description: product.description,
      status: product.status,
      publishedAt: product.publishedAt ? product.publishedAt.toISOString() : null,
      faqs: [...(product.faqs ?? [])]
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map((f) => ({
          id: f.id,
          question: f.question,
          answer: f.answer,
          displayOrder: f.displayOrder,
        })),
      publicGallery,
      deliverableCategories,
      relatedProducts: relatedProducts.map((rel) =>
        CatalogSanitizer.toPublicSummary(rel, publicCdnBaseUrl),
      ),
    };
  }
}
