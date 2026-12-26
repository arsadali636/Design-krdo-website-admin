import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  generatePublicPreviewDerivatives,
  generateWatermarkedLockedThumbnail,
} from "./image-processor.js";

async function createSamplePng(): Promise<Buffer> {
  return sharp({
    create: {
      width: 1200,
      height: 800,
      channels: 3,
      background: { r: 210, g: 195, b: 175 },
    },
  })
    .png()
    .toBuffer();
}

describe("image-processor", () => {
  it("generates optimized WebP and AVIF public previews", async () => {
    const source = await createSamplePng();
    const { webpBuffer, avifBuffer } =
      await generatePublicPreviewDerivatives(source);

    const webpMeta = await sharp(webpBuffer).metadata();
    const avifMeta = await sharp(avifBuffer).metadata();

    expect(webpMeta.format).toBe("webp");
    expect(avifMeta.format).toBe("heif"); // sharp reports AVIF container as heif
    expect(webpMeta.width).toBe(1200);
  });

  it("generates a lower-resolution watermarked WebP locked thumbnail", async () => {
    const source = await createSamplePng();
    const thumb = await generateWatermarkedLockedThumbnail(source);
    const meta = await sharp(thumb).metadata();

    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(720);
  });
});
