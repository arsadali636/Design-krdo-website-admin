import { describe, expect, it } from "vitest";
import { validateMagicBytes } from "./magic-bytes.js";

describe("validateMagicBytes", () => {
  it("accepts valid PNG, JPEG, PDF, and AutoCAD DWG headers", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);
    const pdf = Buffer.from("%PDF-1.7\n...");
    const dwg = Buffer.from("AC1032\x00\x00");

    expect(validateMagicBytes(png, "png").valid).toBe(true);
    expect(validateMagicBytes(jpg, "jpg").valid).toBe(true);
    expect(validateMagicBytes(pdf, "pdf").valid).toBe(true);
    expect(validateMagicBytes(dwg, "dwg").valid).toBe(true);
  });

  it("rejects spoofed PNG containing HTML or executable bytes", () => {
    const htmlAsPng = Buffer.from("<html><script>alert(1)</script></html>");
    const result = validateMagicBytes(htmlAsPng, "png");
    expect(result.valid).toBe(false);
    expect(result.reason).toContain("PNG signature");
  });
});
