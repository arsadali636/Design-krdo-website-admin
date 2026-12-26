import type { PublicProductSummaryDto } from "@designkardo/shared-types";
import { Compass, Layers, Maximize2 } from "lucide-react";
import Link from "next/link";
import { formatInrFromPaise } from "@/lib/format";

export function ProductCard({ product }: { product: PublicProductSummaryDto }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-stone-200 bg-white transition hover:border-stone-400">
      <Link
        href={`/house-plans/${product.slug}`}
        className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-stone-100"
      >
        {product.primaryElevationUrl ? (
          <img
            src={product.primaryElevationUrl}
            alt={`${product.title} 3D Exterior Elevation`}
            loading="lazy"
            className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-stone-500">
            3D Elevation Preview
          </div>
        )}
        {product.vastuCompliant && (
          <span className="absolute left-3 top-3 rounded bg-white/95 px-2 py-0.5 text-[11px] font-medium text-stone-800 shadow-sm">
            Vastu Compliant
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          {product.category && (
            <p className="text-[11px] font-medium uppercase tracking-wider text-stone-500">
              {product.category.name}
            </p>
          )}
          <h3 className="mt-1 text-base font-semibold text-stone-900">
            <Link
              href={`/house-plans/${product.slug}`}
              className="hover:underline"
            >
              {product.title}
            </Link>
          </h3>
          <p className="mt-1.5 line-clamp-2 text-sm text-stone-600">
            {product.shortSummary}
          </p>
        </div>

        <div className="mt-4 space-y-3 border-t border-stone-100 pt-3">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
            {product.plotAreaSqFt && (
              <span className="inline-flex items-center gap-1">
                <Maximize2 className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                {product.plotAreaSqFt} sq ft
              </span>
            )}
            {product.floors && (
              <span className="inline-flex items-center gap-1">
                <Layers className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                {product.floors} Floor{product.floors > 1 ? "s" : ""}
              </span>
            )}
            {product.facing && (
              <span className="inline-flex items-center gap-1">
                <Compass className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                {product.facing}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-lg font-semibold text-stone-900">
              {formatInrFromPaise(product.pricePaise)}
            </span>
            <Link
              href={`/house-plans/${product.slug}`}
              className="text-xs font-medium text-stone-800 underline-offset-4 hover:underline"
            >
              View Package →
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
