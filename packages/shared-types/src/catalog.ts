export type ProductStatusType = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export type AssetCategoryType =
  | "EXTERIOR_3D"
  | "INTERIOR_3D"
  | "FLOOR_PLAN"
  | "FURNITURE_LAYOUT"
  | "TERRACE_PLAN"
  | "WORKING_DRAWING"
  | "ELECTRICAL_LAYOUT"
  | "RCP"
  | "STRUCTURAL_DRAWING"
  | "FOUNDATION_DETAIL"
  | "PDF_DOCUMENT"
  | "DWG_FILE"
  | "OTHER";

export type AssetVisibilityPolicyType =
  | "PUBLIC_PREVIEW"
  | "LOCKED_WITH_PREVIEW"
  | "PURCHASE_ONLY";

export type AssetUploadStatusType =
  | "PENDING_UPLOAD"
  | "UPLOADED_UNVERIFIED"
  | "PROCESSING"
  | "READY"
  | "REJECTED";

export interface PublicProductCategoryDto {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  displayOrder: number;
}

export interface PublicAssetPreviewDto {
  id: string;
  category: AssetCategoryType;
  title: string;
  description: string | null;
  displayOrder: number;
  visibilityPolicy: AssetVisibilityPolicyType;
  isPrimaryElevation: boolean;
  fileExtension: string;
  mimeType: string;
  fileSizeBytes: string;
  isLocked: boolean;
  previewUrl: string | null;
  lockedThumbnailUrl: string | null;
}

export interface PublicDeliverableCategoryGroupDto {
  category: AssetCategoryType;
  displayOrder: number;
  assets: PublicAssetPreviewDto[];
}

export interface PublicProductFaqDto {
  id: string;
  question: string;
  answer: string;
  displayOrder: number;
}

export interface PublicProductSummaryDto {
  id: string;
  slug: string;
  title: string;
  shortSummary: string;
  pricePaise: number;
  currency: string;
  category: { id: string; slug: string; name: string } | null;
  plotWidthFt: number | null;
  plotLengthFt: number | null;
  plotAreaSqFt: number | null;
  builtUpAreaSqFt: number | null;
  floors: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  facing: string | null;
  vastuCompliant: boolean;
  architecturalStyle: string | null;
  inventoryAvailable: boolean;
  primaryElevationUrl: string | null;
}

export interface PublicProductDetailDto extends PublicProductSummaryDto {
  description: string;
  status: ProductStatusType;
  publishedAt: string | null;
  faqs: PublicProductFaqDto[];
  publicGallery: PublicAssetPreviewDto[];
  deliverableCategories: PublicDeliverableCategoryGroupDto[];
  relatedProducts: PublicProductSummaryDto[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
