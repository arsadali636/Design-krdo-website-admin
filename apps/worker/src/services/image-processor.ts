import sharp from "sharp";

export interface PublicPreviewDerivatives {
  webpBuffer: Buffer;
  avifBuffer: Buffer;
}

/**
 * Generates optimized WebP and AVIF public preview derivatives (EXIF stripped).
 */
export async function generatePublicPreviewDerivatives(
  sourceBuffer: Buffer,
): Promise<PublicPreviewDerivatives> {
  const basePipeline = sharp(sourceBuffer)
    .rotate() // Auto-orient and strip EXIF metadata by default
    .resize({
      width: 1600,
      withoutEnlargement: true,
    });

  const [webpBuffer, avifBuffer] = await Promise.all([
    basePipeline.clone().webp({ quality: 82 }).toBuffer(),
    basePipeline.clone().avif({ quality: 72 }).toBuffer(),
  ]);

  return { webpBuffer, avifBuffer };
}

/**
 * Generates a low-resolution watermarked WebP thumbnail for LOCKED_WITH_PREVIEW assets.
 */
export async function generateWatermarkedLockedThumbnail(
  sourceBuffer: Buffer,
): Promise<Buffer> {
  const resized = await sharp(sourceBuffer)
    .rotate()
    .resize({
      width: 720,
      withoutEnlargement: true,
    })
    .blur(1.2)
    .toBuffer();

  const meta = await sharp(resized).metadata();
  const width = meta.width ?? 720;
  const height = meta.height ?? 480;

  const watermarkSvg = Buffer.from(`
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="rgba(15, 23, 42, 0.18)" />
      <g transform="translate(${width / 2}, ${height / 2}) rotate(-24)">
        <text
          x="0"
          y="0"
          text-anchor="middle"
          font-family="Arial, sans-serif"
          font-size="${Math.max(22, Math.round(width / 18))}"
          font-weight="bold"
          fill="rgba(255, 255, 255, 0.65)"
          letter-spacing="4"
        >DESIGNKARDO PREVIEW</text>
      </g>
    </svg>
  `);

  return sharp(resized)
    .composite([{ input: watermarkSvg, gravity: "center" }])
    .webp({ quality: 70 })
    .toBuffer();
}
