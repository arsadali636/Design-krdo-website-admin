import type { AssetCategoryType } from "@designkardo/shared-types";

export const ASSET_CATEGORY_LABELS: Record<AssetCategoryType, string> = {
  EXTERIOR_3D: "Exterior 3D Renders",
  INTERIOR_3D: "Interior 3D Renders",
  FLOOR_PLAN: "Floor Plans",
  FURNITURE_LAYOUT: "Furniture Layouts",
  TERRACE_PLAN: "Terrace Plans",
  WORKING_DRAWING: "Working Drawings",
  ELECTRICAL_LAYOUT: "Electrical Layouts",
  RCP: "Reflected Ceiling Plans (RCP)",
  STRUCTURAL_DRAWING: "Structural Drawings",
  FOUNDATION_DETAIL: "Foundation Details",
  PDF_DOCUMENT: "PDF Documents",
  DWG_FILE: "DWG CAD Files",
  OTHER: "Other Deliverables",
};

export const ALL_ASSET_CATEGORIES: AssetCategoryType[] = [
  "EXTERIOR_3D",
  "INTERIOR_3D",
  "FLOOR_PLAN",
  "FURNITURE_LAYOUT",
  "TERRACE_PLAN",
  "WORKING_DRAWING",
  "ELECTRICAL_LAYOUT",
  "RCP",
  "STRUCTURAL_DRAWING",
  "FOUNDATION_DETAIL",
  "PDF_DOCUMENT",
  "DWG_FILE",
  "OTHER",
];

export function formatInrFromPaise(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

export function formatFileSize(bytes: string | number): string {
  const value = typeof bytes === "string" ? Number(bytes) : bytes;
  if (!Number.isFinite(value) || value <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const num = value / Math.pow(1024, idx);
  return `${num.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatUtcDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}
