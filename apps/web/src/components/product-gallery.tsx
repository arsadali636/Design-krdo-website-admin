"use client";

import type { PublicAssetPreviewDto } from "@designkardo/shared-types";
import { Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useState } from "react";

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
  const initialUrl = primaryElevationUrl ?? images[0]?.previewUrl ?? null;
  const [activeUrl, setActiveUrl] = useState<string | null>(initialUrl);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxOpen(false);
        setZoomed(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen]);

  return (
    <div className="space-y-3">
      <div className="group relative flex min-h-[340px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#E7EAE5] bg-white p-3 shadow-sm">
        {activeUrl ? (
          <>
            <img
              src={activeUrl}
              alt={`${title} — Architectural 3D Exterior Elevation`}
              onClick={() => setLightboxOpen(true)}
              className="max-h-[680px] w-full cursor-zoom-in rounded-xl object-contain transition duration-300"
            />
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Zoom architectural elevation preview"
              className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-lg border border-[#E7EAE5] bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#202622] shadow-sm backdrop-blur transition hover:border-[#153C32] hover:text-[#153C32]"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              Zoom Preview
            </button>
          </>
        ) : (
          <div className="flex h-80 items-center justify-center text-sm text-[#737B75]">
            3D Elevation preview unavailable
          </div>
        )}
      </div>

      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-5">
          {images.map((img) => {
            const url = img.previewUrl!;
            const isSelected = activeUrl === url;
            return (
              <button
                key={img.id}
                type="button"
                onClick={() => setActiveUrl(url)}
                className={`aspect-[4/3] overflow-hidden rounded-lg border bg-[#F7F8F5] transition ${
                  isSelected
                    ? "border-[#153C32] ring-2 ring-[#153C32]/20"
                    : "border-[#E7EAE5] opacity-80 hover:opacity-100"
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

      {/* Lightbox Zoom Modal */}
      {lightboxOpen && activeUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title} enlarged elevation preview`}
          onClick={() => {
            setLightboxOpen(false);
            setZoomed(false);
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#202622]/90 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mb-3 flex w-full max-w-5xl items-center justify-between gap-3 text-white"
          >
            <p className="truncate text-sm font-medium">{title}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/25"
              >
                {zoomed ? (
                  <>
                    <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Fit View
                  </>
                ) : (
                  <>
                    <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                    Zoom 1.5x
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightboxOpen(false);
                  setZoomed(false);
                }}
                aria-label="Close zoom modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white transition hover:bg-white/25"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] w-full max-w-5xl overflow-auto rounded-2xl bg-white p-4 shadow-2xl"
          >
            <img
              src={activeUrl}
              alt={`${title} — High-resolution architectural preview`}
              className={`mx-auto object-contain transition-transform duration-200 ${
                zoomed ? "scale-150 cursor-zoom-out" : "max-h-[75vh] w-full cursor-zoom-in"
              }`}
              onClick={() => setZoomed((z) => !z)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
