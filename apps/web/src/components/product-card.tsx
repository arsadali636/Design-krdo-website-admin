import type { PublicProductSummaryDto } from "@designkardo/shared-types";
import { Compass, Layers, Maximize2 } from "lucide-react";
import Link from "next/link";
import { ElevationImage } from "@/components/elevation-image";
import { formatInrFromPaise } from "@/lib/format";

export function ProductCard({ product }: { product: PublicProductSummaryDto }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#E7EAE5] bg-white transition duration-200 hover:border-[#8FA99A] hover:shadow-md">
      <Link
        href={`/house-plans/${product.slug}`}
        className="relative flex aspect-[4/5] items-center justify-center overflow-hidden bg-[#F7F8F5]"
      >
        <ElevationImage
          src={product.primaryElevationUrl}
          alt={`${product.title} 3D Exterior Elevation`}
          loading="lazy"
          className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.02]"
        />
        {product.vastuCompliant && (
          <span className="absolute left-3 top-3 rounded-md border border-[#E7EAE5] bg-white/95 px-2.5 py-1 text-[11px] font-medium text-[#153C32] shadow-sm">
            Vastu Compliant
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          {product.category && (
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B99A62]">
              {product.category.name}
            </p>
          )}
          <h3 className="mt-1.5 text-base font-semibold leading-snug text-[#202622]">
            <Link
              href={`/house-plans/${product.slug}`}
              className="transition hover:text-[#153C32]"
            >
              {product.title}
            </Link>
          </h3>
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#737B75]">
            {product.shortSummary}
          </p>
        </div>

        <div className="mt-4 space-y-3 border-t border-[#E7EAE5] pt-3.5">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#737B75]">
            {product.plotAreaSqFt && (
              <span className="inline-flex items-center gap-1">
                <Maximize2
                  className="h-3.5 w-3.5 text-[#8FA99A]"
                  aria-hidden="true"
                />
                {product.plotAreaSqFt} sq ft
              </span>
            )}
            {product.floors && (
              <span className="inline-flex items-center gap-1">
                <Layers
                  className="h-3.5 w-3.5 text-[#8FA99A]"
                  aria-hidden="true"
                />
                {product.floors} Floor{product.floors > 1 ? "s" : ""}
              </span>
            )}
            {product.facing && (
              <span className="inline-flex items-center gap-1">
                <Compass
                  className="h-3.5 w-3.5 text-[#8FA99A]"
                  aria-hidden="true"
                />
                {product.facing}
              </span>
            )}
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <span className="text-lg font-semibold text-[#202622]">
              {formatInrFromPaise(product.pricePaise)}
            </span>
            <Link
              href={`/house-plans/${product.slug}`}
              className="text-xs font-semibold text-[#153C32] underline-offset-4 hover:underline"
            >
              View Package →
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
