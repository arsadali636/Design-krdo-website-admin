import { normalizeExtension } from "@designkardo/validation";

export interface MagicByteValidationResult {
  valid: boolean;
  detectedType?: string;
  reason?: string;
}

function startsWithBytes(buf: Buffer, bytes: number[], offset = 0): boolean {
  if (buf.length < offset + bytes.length) return false;
  return bytes.every((b, idx) => buf[offset + idx] === b);
}

/**
 * Inspects file header magic bytes to prevent MIME/extension spoofing.
 */
export function validateMagicBytes(
  buffer: Buffer,
  fileExtension: string,
): MagicByteValidationResult {
  const ext = normalizeExtension(fileExtension);

  if (buffer.length < 4) {
    return { valid: false, reason: "File is too small to be valid" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (ext === "png") {
    const ok = startsWithBytes(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    return ok
      ? { valid: true, detectedType: "image/png" }
      : { valid: false, reason: "File header does not match PNG signature" };
  }

  // JPEG: FF D8 FF
  if (ext === "jpg" || ext === "jpeg") {
    const ok = startsWithBytes(buffer, [0xff, 0xd8, 0xff]);
    return ok
      ? { valid: true, detectedType: "image/jpeg" }
      : { valid: false, reason: "File header does not match JPEG signature" };
  }

  // WebP: RIFF....WEBP
  if (ext === "webp") {
    const ok =
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP";
    return ok
      ? { valid: true, detectedType: "image/webp" }
      : { valid: false, reason: "File header does not match WebP signature" };
  }

  // AVIF: ....ftypavif or ....ftypavis
  if (ext === "avif") {
    const box = buffer.subarray(4, 12).toString("ascii");
    const ok = box === "ftypavif" || box === "ftypavis";
    return ok
      ? { valid: true, detectedType: "image/avif" }
      : { valid: false, reason: "File header does not match AVIF signature" };
  }

  // PDF: %PDF-
  if (ext === "pdf") {
    const ok = buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    return ok
      ? { valid: true, detectedType: "application/pdf" }
      : { valid: false, reason: "File header does not match PDF signature" };
  }

  // DWG: AC10xx (AutoCAD version header)
  if (ext === "dwg") {
    const header = buffer.subarray(0, 4).toString("ascii");
    const ok = header === "AC10";
    return ok
      ? { valid: true, detectedType: "application/acad" }
      : { valid: false, reason: "File header does not match AutoCAD DWG signature" };
  }

  // ZIP: PK\x03\x04
  if (ext === "zip") {
    const ok = startsWithBytes(buffer, [0x50, 0x4b, 0x03, 0x04]);
    return ok
      ? { valid: true, detectedType: "application/zip" }
      : { valid: false, reason: "File header does not match ZIP signature" };
  }

  // DXF: ASCII CAD drawing containing SECTION / 0
  if (ext === "dxf") {
    const textHead = buffer.subarray(0, 256).toString("utf8");
    const ok = textHead.includes("SECTION") || textHead.trimStart().startsWith("0");
    return ok
      ? { valid: true, detectedType: "application/dxf" }
      : { valid: false, reason: "File header does not match DXF format" };
  }

  return { valid: false, reason: `Unsupported extension for magic-byte check: .${ext}` };
}
