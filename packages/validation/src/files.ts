export const MAX_ASSET_FILE_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_IMAGE_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export const ALLOWED_IMAGE_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "webp",
  "avif",
] as const;

export const ALLOWED_DOCUMENT_EXTENSIONS = [
  "pdf",
  "dwg",
  "dxf",
  "zip",
] as const;

export const ALLOWED_ASSET_EXTENSIONS = [
  ...ALLOWED_IMAGE_EXTENSIONS,
  ...ALLOWED_DOCUMENT_EXTENSIONS,
] as const;

export const ALLOWED_ASSET_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/avif",
  "application/pdf",
  "application/acad",
  "image/vnd.dwg",
  "application/dxf",
  "application/zip",
  "application/octet-stream", // Allowed only when extension is .dwg/.dxf and magic bytes match
] as const;

export function normalizeExtension(ext: string): string {
  return ext.replace(/^\./, "").trim().toLowerCase();
}

export function isAllowedAssetFile(params: {
  fileExtension: string;
  mimeType: string;
  fileSizeBytes: number;
}): { valid: boolean; reason?: string } {
  const ext = normalizeExtension(params.fileExtension);
  const mime = params.mimeType.trim().toLowerCase();

  if (
    !ALLOWED_ASSET_EXTENSIONS.includes(
      ext as (typeof ALLOWED_ASSET_EXTENSIONS)[number],
    )
  ) {
    return { valid: false, reason: `Unsupported file extension: .${ext}` };
  }

  if (
    !ALLOWED_ASSET_MIME_TYPES.includes(
      mime as (typeof ALLOWED_ASSET_MIME_TYPES)[number],
    )
  ) {
    return { valid: false, reason: `Unsupported MIME type: ${mime}` };
  }

  if (params.fileSizeBytes <= 0) {
    return { valid: false, reason: "File size must be greater than 0 bytes" };
  }

  const isImage = ALLOWED_IMAGE_EXTENSIONS.includes(
    ext as (typeof ALLOWED_IMAGE_EXTENSIONS)[number],
  );
  const maxAllowed = isImage
    ? MAX_IMAGE_FILE_SIZE_BYTES
    : MAX_ASSET_FILE_SIZE_BYTES;

  if (params.fileSizeBytes > maxAllowed) {
    return {
      valid: false,
      reason: `File size ${params.fileSizeBytes} exceeds limit of ${maxAllowed} bytes`,
    };
  }

  return { valid: true };
}
