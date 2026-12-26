"use client";

import type { PublicAssetPreviewDto } from "@designkardo/shared-types";
import { useState } from "react";

export function ProductGallery({
  title,
  primaryElevationUrl,
  publicGallery,
}: {
  title: string;
  primaryElevationUrl: string | null;
  publicGallery: PublicAssetPreviewDto[];
}) {
  const images = publicGallery.filter((a) => Boolean(a.previewUrl));
  const initialUrl =
    primaryElevationUrl ?? images[0]?.previewUrl ?? null;
  const [activeUrl, setActiveUrl] = useState<string | null>(initialUrl);

  return (
    <div className="space-y-3">
      <div className="flex min-h-[320px] w-full items-center justify-center overflow-hidden rounded-lg border border-stone-200 bg-stone-100">
        {activeUrl ? (
          <img
            src={activeUrl}
            alt={`${title} — Architectural 3D Exterior Elevation`}
            className="max-h-[680px] w-full object-contain"
          />
        ) : (
          <div className="flex h-80 items-center justify-center text-sm text-stone-500">
            3D Elevation preview unavailable
          </div>
        )}
      </div>

      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {images.map((img) => {
            const url = img.previewUrl!;
            const isSelected = activeUrl === url;
            return (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveUrl(url)}
                className={`aspect-[4/3] overflow-hidden rounded border bg-stone-100 transition ${
                  isSelected
                    ? "border-stone-900 ring-2 ring-stone-900/20"
                    : "border-stone-200 opacity-80 hover:opacity-100"
                }`}
              >
                <img
                  src={url}
                  alt={img.title}
                  loading="lazy"
                  className="h-full w-full object-contain"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
