"use client";

import type {
  PublicProductCategoryDto,
  PublicProductSummaryDto,
} from "@designkardo/shared-types";
import {
  ArrowRight,
  Compass,
  Layers,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { formatInrFromPaise } from "@/lib/format";

export function ElevationsGalleryClient({
  products,
  categories,
  apiError = false,
}: {
  products: PublicProductSummaryDto[];
  categories: PublicProductCategoryDto[];
  apiError?: boolean;
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [selectedStyle, setSelectedStyle] = useState<string>("");
  const [plotSizeBucket, setPlotSizeBucket] = useState<string>("");
  const [lightboxItem, setLightboxItem] =
    useState<PublicProductSummaryDto | null>(null);
  const [zoomed, setZoomed] = useState(false);

  const elevationProducts = useMemo(
    () => products.filter((p) => Boolean(p.primaryElevationUrl)),
    [products],
  );

  const availableStyles = useMemo(() => {
    const styles = new Set<string>();
    for (const p of elevationProducts) {
      if (p.architecturalStyle?.trim()) {
        styles.add(p.architecturalStyle.trim());
      }
    }
    return Array.from(styles).sort();
  }, [elevationProducts]);

  const filtered = useMemo(() => {
    return elevationProducts.filter((p) => {
      if (selectedCategory && p.category?.slug !== selectedCategory) {
        return false;
      }
      if (
        selectedStyle &&
        (p.architecturalStyle?.trim() ?? "") !== selectedStyle
      ) {
        return false;
      }
      if (plotSizeBucket === "small" && (p.plotAreaSqFt ?? 0) > 1200) {
        return false;
      }
      if (
        plotSizeBucket === "medium" &&
        ((p.plotAreaSqFt ?? 0) <= 1200 || (p.plotAreaSqFt ?? 0) > 2400)
      ) {
        return false;
      }
      if (plotSizeBucket === "large" && (p.plotAreaSqFt ?? 0) <= 2400) {
        return false;
      }
      return true;
    });
  }, [elevationProducts, selectedCategory, selectedStyle, plotSizeBucket]);

  useEffect(() => {
    if (!lightboxItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxItem(null);
        setZoomed(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxItem]);

  if (apiError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
        Unable to load 3D elevations right now. Please try again shortly.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Filters */}
      <div className="grid gap-4 rounded-2xl border border-[#E7EAE5] bg-white p-5 shadow-sm sm:grid-cols-3">
        <div>
          <label
            htmlFor="elev-category"
            className="block text-xs font-medium text-[#202622]"
          >
            Category
          </label>
          <select
            id="elev-category"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-3 py-2 text-sm text-[#202622]"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="elev-plot-size"
            className="block text-xs font-medium text-[#202622]"
          >
            Plot Size
          </label>
          <select
            id="elev-plot-size"
            value={plotSizeBucket}
            onChange={(e) => setPlotSizeBucket(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-3 py-2 text-sm text-[#202622]"
          >
            <option value="">All Plot Sizes</option>
            <option value="small">Up to 1,200 sq ft</option>
            <option value="medium">1,201 – 2,400 sq ft</option>
            <option value="large">Above 2,400 sq ft</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="elev-style"
            className="block text-xs font-medium text-[#202622]"
          >
            Architectural Style
          </label>
          <select
            id="elev-style"
            value={selectedStyle}
            onChange={(e) => setSelectedStyle(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-3 py-2 text-sm text-[#202622]"
          >
            <option value="">All Styles</option>
            {availableStyles.map((style) => (
              <option key={style} value={style}>
                {style}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E7EAE5] bg-white p-12 text-center">
          <p className="text-sm font-medium text-[#202622]">
            No published 3D elevations match the selected filters.
          </p>
          {(selectedCategory || selectedStyle || plotSizeBucket) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("");
                setSelectedStyle("");
                setPlotSizeBucket("");
              }}
              className="mt-4 rounded-lg bg-[#153C32] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#102E26]"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#E7EAE5] bg-white shadow-sm transition hover:border-[#8FA99A] hover:shadow-md"
            >
              <div className="relative aspect-[4/5] overflow-hidden bg-[#F7F8F5]">
                <img
                  src={item.primaryElevationUrl!}
                  alt={`${item.title} 3D Exterior Elevation`}
                  loading="lazy"
                  onClick={() => setLightboxItem(item)}
                  className="h-full w-full cursor-zoom-in object-contain transition duration-500 group-hover:scale-[1.02]"
                />
                <button
                  type="button"
                  onClick={() => setLightboxItem(item)}
                  aria-label={`Zoom ${item.title}`}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg border border-[#E7EAE5] bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-[#202622] shadow-sm transition hover:border-[#153C32] hover:text-[#153C32]"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Zoom
                </button>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {item.category && (
                      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B99A62]">
                        {item.category.name}
                      </span>
                    )}
                    {item.architecturalStyle && (
                      <span className="rounded bg-[#EBF1EE] px-2 py-0.5 text-[10px] font-semibold text-[#153C32]">
                        {item.architecturalStyle}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-base font-semibold text-[#202622]">
                    <Link
                      href={`/house-plans/${item.slug}`}
                      className="hover:text-[#153C32]"
                    >
                      {item.title}
                    </Link>
                  </h2>
                  <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#737B75]">
                    {item.plotAreaSqFt && (
                      <span>{item.plotAreaSqFt} sq ft</span>
                    )}
                    {item.floors && (
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3.5 w-3.5 text-[#8FA99A]" aria-hidden="true" />
                        {item.floors} Floor{item.floors > 1 ? "s" : ""}
                      </span>
                    )}
                    {item.facing && (
                      <span className="inline-flex items-center gap-1">
                        <Compass className="h-3.5 w-3.5 text-[#8FA99A]" aria-hidden="true" />
                        {item.facing}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E7EAE5] pt-3.5">
                  <span className="text-base font-semibold text-[#202622]">
                    {formatInrFromPaise(item.pricePaise)}
                  </span>
                  <Link
                    href={`/house-plans/${item.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#153C32] hover:underline"
                  >
                    View Project
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Lightbox Zoom Modal */}
      {lightboxItem && lightboxItem.primaryElevationUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          onClick={() => {
            setLightboxItem(null);
            setZoomed(false);
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#202622]/90 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mb-3 flex w-full max-w-5xl items-center justify-between gap-3 text-white"
          >
            <p className="truncate text-sm font-medium">{lightboxItem.title}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/25"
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
                  setLightboxItem(null);
                  setZoomed(false);
                }}
                aria-label="Close zoom modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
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
              src={lightboxItem.primaryElevationUrl}
              alt={lightboxItem.title}
              onClick={() => setZoomed((z) => !z)}
              className={`mx-auto object-contain transition-transform duration-200 ${
                zoomed
                  ? "scale-150 cursor-zoom-out"
                  : "max-h-[75vh] w-full cursor-zoom-in"
              }`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
