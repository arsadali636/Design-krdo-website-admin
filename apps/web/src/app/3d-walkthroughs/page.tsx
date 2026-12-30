import type { Metadata } from "next";
import { ArrowRight, Film, PlayCircle, Sparkles } from "lucide-react";
import Link from "next/link";
import { webApi } from "@/lib/api-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "3D Architectural Walkthroughs",
  description:
    "Explore DesignKardo's 3D architectural walkthroughs or request bespoke residential exterior and interior visualization.",
  alternates: { canonical: "/3d-walkthroughs" },
};

interface WalkthroughItem {
  productId: string;
  productSlug: string;
  productTitle: string;
  assetId: string;
  assetTitle: string;
  videoUrl: string;
  mimeType: string;
}

export default async function ThreeDWalkthroughsPage() {
  let walkthroughs: WalkthroughItem[] = [];
  let apiError = false;

  try {
    const list = await webApi.catalog.listProducts({ page: 1, limit: 12 });
    const details = await Promise.allSettled(
      list.items.map((item) => webApi.catalog.getProductBySlug(item.slug)),
    );
    for (const res of details) {
      if (res.status !== "fulfilled") continue;
      const product = res.value;
      for (const asset of product.publicGallery) {
        if (
          asset.previewUrl &&
          asset.mimeType.toLowerCase().startsWith("video/")
        ) {
          walkthroughs.push({
            productId: product.id,
            productSlug: product.slug,
            productTitle: product.title,
            assetId: asset.id,
            assetTitle: asset.title,
            videoUrl: asset.previewUrl,
            mimeType: asset.mimeType,
          });
        }
      }
    }
  } catch {
    apiError = true;
  }

  return (
    <main>
      <section className="border-b border-[#E7EAE5] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B99A62]">
            Spatial Visualization · Motion Studies
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#202622] sm:text-4xl">
            3D Architectural Walk Throughs
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#737B75]">
            Experience exterior approaches, double-height living spaces, and
            natural daylighting transitions before construction begins.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {apiError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
            Unable to check walkthrough media right now. Please try again
            shortly.
          </div>
        ) : walkthroughs.length > 0 ? (
          <div className="grid gap-8 md:grid-cols-2">
            {walkthroughs.map((item) => (
              <article
                key={item.assetId}
                className="overflow-hidden rounded-2xl border border-[#E7EAE5] bg-white shadow-sm"
              >
                <div className="aspect-video bg-[#202622]">
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    className="h-full w-full"
                    aria-label={`${item.productTitle} — ${item.assetTitle}`}
                  >
                    <source src={item.videoUrl} type={item.mimeType} />
                  </video>
                </div>
                <div className="flex items-center justify-between gap-4 p-5">
                  <div>
                    <h2 className="text-base font-semibold text-[#202622]">
                      {item.assetTitle}
                    </h2>
                    <p className="mt-0.5 text-xs text-[#737B75]">
                      {item.productTitle}
                    </p>
                  </div>
                  <Link
                    href={`/house-plans/${item.productSlug}`}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#153C32] hover:underline"
                  >
                    View Package
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E7EAE5] bg-white p-8 shadow-sm sm:p-12">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF1EE] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#153C32]">
                  <PlayCircle className="h-3.5 w-3.5 text-[#B99A62]" aria-hidden="true" />
                  Coming Soon · Studio Curation
                </span>
                <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[#202622]">
                  3D Walkthrough Library Is Under Studio Production
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#737B75]">
                  Published catalog packages currently include high-resolution 3D
                  exterior elevations and complete technical drawing sets.
                  Full-motion 3D walkthrough videos are being curated for upcoming
                  releases and are available for bespoke residential commissions.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/contact"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#153C32] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#102E26]"
                  >
                    Inquire for Custom 3D Walkthrough
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/3d-elevations"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] px-5 py-3 text-sm font-semibold text-[#202622] transition hover:border-[#8FA99A]"
                  >
                    Browse 3D Elevations
                  </Link>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E7EAE5] bg-[#F7F8F5] p-6 lg:col-span-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#153C32]">
                  <Film className="h-4 w-4 text-[#B99A62]" aria-hidden="true" />
                  Custom Visualization Scope
                </div>
                <ul className="mt-4 space-y-2.5 text-xs text-[#737B75]">
                  <li className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#153C32]" aria-hidden="true" />
                    <span>Day &amp; dusk exterior facade lighting walkthroughs</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#153C32]" aria-hidden="true" />
                    <span>Interior living, kitchen &amp; staircase spatial flow</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#153C32]" aria-hidden="true" />
                    <span>Coordinated directly with your floor plan &amp; CAD set</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
