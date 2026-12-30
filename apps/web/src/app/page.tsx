import type { Metadata } from "next";
import {
  ArrowRight,
  Box,
  CheckCircle2,
  Compass,
  FileCode2,
  Layers,
  PlayCircle,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { ConstructionCostEstimator } from "@/components/construction-cost-estimator";
import { ProductCard } from "@/components/product-card";
import { webApi } from "@/lib/api-client";
import { formatInrFromPaise } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "DesignKardo — Ready-Made House Plans, 3D Elevations & Drawings",
  description:
    "Explore execution-ready Indian residential house plans, 3D exterior elevations, working drawings, electrical, RCP, structural, PDF and DWG packages.",
  alternates: { canonical: "/" },
};

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Select Your Plot & Design",
    description:
      "Filter architectural packages by plot dimensions, built-up area, floors, bedrooms, facing, and Vastu compliance.",
  },
  {
    step: "02",
    title: "Inspect Deliverables Transparently",
    description:
      "Preview the 3D exterior elevation and review every included drawing category — floor plans, electrical, RCP, structural, PDF, and DWG.",
  },
  {
    step: "03",
    title: "Download Project Library",
    description:
      "Once your order is verified, unlock your categorized project library with authorized private downloads anytime from your account.",
  },
];

const HOME_FAQS = [
  {
    q: "What files are included in a DesignKardo architectural package?",
    a: "Each package clearly lists its included deliverables before purchase, covering 3D exterior elevations, floor plans, working drawings, electrical layouts, RCP, structural drawings, and PDF/DWG files.",
  },
  {
    q: "Are the plans tailored for Indian plot sizes and Vastu?",
    a: "Yes. Every DesignKardo design specifies plot width/length in feet, built-up area in sq ft, facing direction, and whether the layout is Vastu compliant.",
  },
  {
    q: "Can I request custom architectural or interior modifications?",
    a: "Yes — visit our Custom Design studio page to explore bespoke residential planning and technical drawing services.",
  },
];

export default async function HomePage() {
  const [categoriesResult, productsResult] = await Promise.allSettled([
    webApi.catalog.listCategories(),
    webApi.catalog.listProducts({ page: 1, limit: 6 }),
  ]);

  const categories =
    categoriesResult.status === "fulfilled" ? categoriesResult.value : [];
  const products =
    productsResult.status === "fulfilled" ? productsResult.value.items : [];
  const apiUnavailable =
    categoriesResult.status === "rejected" &&
    productsResult.status === "rejected";

  const heroProduct =
    products.find((p) => Boolean(p.primaryElevationUrl)) ?? products[0] ?? null;
  const elevationProducts = products
    .filter((p) => Boolean(p.primaryElevationUrl))
    .slice(0, 3);

  return (
    <main>
      {/* 1. Architectural Hero Section */}
      <section className="border-b border-[#E7EAE5] bg-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B99A62]">
              Architectural Studio &amp; Marketplace · India
            </p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-[#202622] sm:text-5xl sm:leading-[1.12]">
              Complete architectural design packages, built for Indian homes.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#737B75] sm:text-lg">
              Designed by DesignKardo&apos;s in-house architects. Explore
              execution-ready residential packages uniting 3D exterior
              elevations, floor plans, electrical, RCP, structural drawings,
              PDFs, and DWG files.
            </p>

            <search className="mt-8">
              <form
                action="/house-plans"
                method="GET"
                className="flex flex-col gap-3 sm:flex-row"
              >
                <div className="relative flex-1">
                  <label htmlFor="hero-search" className="sr-only">
                    Search house plans
                  </label>
                  <Search
                    className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[#737B75]"
                    aria-hidden="true"
                  />
                  <input
                    id="hero-search"
                    name="q"
                    type="search"
                    placeholder="Search 30x40 duplex, East facing, contemporary villa…"
                    className="w-full rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] py-3 pl-11 pr-4 text-sm text-[#202622] placeholder:text-[#737B75] sm:text-base"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#153C32] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#102E26]"
                >
                  Explore Plans
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </search>

            <div className="mt-6 flex flex-wrap items-center gap-4 text-xs font-medium text-[#737B75]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2
                  className="h-4 w-4 text-[#153C32]"
                  aria-hidden="true"
                />
                Ready-to-execute PDF &amp; DWG sets
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2
                  className="h-4 w-4 text-[#153C32]"
                  aria-hidden="true"
                />
                Verified Indian plot &amp; Vastu specs
              </span>
              <Link
                href="/custom-design"
                className="font-semibold text-[#153C32] underline-offset-4 hover:underline"
              >
                Need a custom site plan? →
              </Link>
            </div>
          </div>

          {/* Right: Real Product 3D Elevation Showcase */}
          <div className="lg:col-span-5">
            {heroProduct && heroProduct.primaryElevationUrl ? (
              <Link
                href={`/house-plans/${heroProduct.slug}`}
                className="group block overflow-hidden rounded-2xl border border-[#E7EAE5] bg-[#F7F8F5] p-4 shadow-sm transition hover:border-[#8FA99A] hover:shadow-md"
              >
                <div className="aspect-[4/5] overflow-hidden rounded-xl bg-white">
                  <img
                    src={heroProduct.primaryElevationUrl}
                    alt={`${heroProduct.title} 3D Exterior Elevation`}
                    className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="mt-4 flex items-end justify-between gap-3 px-1">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B99A62]">
                      Featured Architectural Package
                    </p>
                    <p className="mt-1 truncate text-sm font-semibold text-[#202622]">
                      {heroProduct.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#737B75]">
                      {heroProduct.plotAreaSqFt
                        ? `${heroProduct.plotAreaSqFt} sq ft`
                        : "Execution-ready package"}
                      {heroProduct.facing ? ` · ${heroProduct.facing} Facing` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#153C32] px-3 py-1.5 text-xs font-semibold text-white">
                    {formatInrFromPaise(heroProduct.pricePaise)}
                  </span>
                </div>
              </Link>
            ) : (
              <div className="flex aspect-[4/5] flex-col items-center justify-center rounded-2xl border border-[#E7EAE5] bg-[#F7F8F5] p-8 text-center">
                <Layers className="h-8 w-8 text-[#8FA99A]" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-[#202622]">
                  DesignKardo Studio Packages
                </p>
                <p className="mt-1 text-xs text-[#737B75]">
                  Browse our residential floor plans and 3D elevations.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Value Pillars */}
      <section className="border-b border-[#E7EAE5] bg-[#F7F8F5] py-10">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3.5 rounded-xl border border-[#E7EAE5] bg-white p-5">
            <Layers
              className="mt-0.5 h-5 w-5 shrink-0 text-[#153C32]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-semibold text-[#202622]">
                Complete Drawing Sets
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#737B75]">
                Architectural floor plans, working drawings, electrical, RCP,
                and structural details organized by category.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5 rounded-xl border border-[#E7EAE5] bg-white p-5">
            <Compass
              className="mt-0.5 h-5 w-5 shrink-0 text-[#153C32]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-semibold text-[#202622]">
                Indian Plot &amp; Vastu Specs
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#737B75]">
                Clear plot dimensions in feet, built-up area in sq ft, facing
                orientation, and Vastu compliance.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5 rounded-xl border border-[#E7EAE5] bg-white p-5">
            <FileCode2
              className="mt-0.5 h-5 w-5 shrink-0 text-[#153C32]"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-semibold text-[#202622]">
                PDF &amp; Editable DWG
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#737B75]">
                Verified project files stored securely and delivered directly
                through your DesignKardo purchase library.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Featured Architectural Packages */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B99A62]">
              Ready-Made Portfolio
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#202622] sm:text-3xl">
              Featured Architectural Packages
            </h2>
            <p className="mt-1 text-sm text-[#737B75]">
              Complete residential designs with 3D exterior previews and
              technical deliverables.
            </p>
          </div>
          <Link
            href="/house-plans"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#153C32] hover:underline"
          >
            Browse Floor Plans
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {apiUnavailable ? (
          <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
            Catalog service is currently starting up. Please refresh in a moment
            to browse published house plans.
          </div>
        ) : products.length === 0 ? (
          <div className="mt-8 rounded-xl border border-[#E7EAE5] bg-white p-10 text-center text-sm text-[#737B75]">
            Published house plans will appear here once curated in the studio
            catalog.
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Floor Plan Collection & Categories */}
      <section className="border-y border-[#E7EAE5] bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B99A62]">
                Floor Plan Collection
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#202622]">
                Architectural Categories
              </h2>
              <p className="mt-1 text-sm text-[#737B75]">
                Browse designs curated by residential typology and architectural
                style.
              </p>
            </div>
            <Link
              href="/house-plans"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#153C32] hover:underline"
            >
              All Plans
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {categories.length > 0 ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/house-plans?categorySlug=${encodeURIComponent(cat.slug)}`}
                  className="group rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] p-6 transition hover:border-[#8FA99A] hover:bg-white hover:shadow-sm"
                >
                  <h3 className="text-base font-semibold text-[#202622] group-hover:text-[#153C32]">
                    {cat.name}
                  </h3>
                  {cat.description && (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#737B75]">
                      {cat.description}
                    </p>
                  )}
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#153C32]">
                    Explore category
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="mt-6 text-sm text-[#737B75]">
              Categories will appear once published in the catalog.
            </p>
          )}
        </div>
      </section>

      {/* 5. 3D Elevation Showcase */}
      <section
        id="elevations"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B99A62]">
              Exterior Visualization
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#202622]">
              3D Elevation Showcase
            </h2>
            <p className="mt-1 text-sm text-[#737B75]">
              Photorealistic 3D facade studies paired with matching floor plans
              and working drawings.
            </p>
          </div>
          <Link
            href="/3d-elevations"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#153C32] hover:underline"
          >
            View All Elevations
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {elevationProducts.length > 0 ? (
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {elevationProducts.map((item) => (
              <Link
                key={item.id}
                href={`/house-plans/${item.slug}`}
                className="group overflow-hidden rounded-xl border border-[#E7EAE5] bg-white transition hover:border-[#8FA99A] hover:shadow-md"
              >
                <div className="aspect-[4/5] bg-[#F7F8F5]">
                  <img
                    src={item.primaryElevationUrl!}
                    alt={`${item.title} 3D Elevation`}
                    loading="lazy"
                    className="h-full w-full object-contain transition duration-500 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="border-t border-[#E7EAE5] p-4">
                  <p className="truncate text-sm font-semibold text-[#202622]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs text-[#737B75]">
                    {item.architecturalStyle ?? "Contemporary"} ·{" "}
                    {formatInrFromPaise(item.pricePaise)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-xl border border-[#E7EAE5] bg-white p-8 text-center text-sm text-[#737B75]">
            3D elevation showcases appear automatically as packages with public
            elevation previews are published.
          </div>
        )}
      </section>

      {/* 6. 3D Walkthrough & 3D Models Experiences */}
      <section className="border-y border-[#E7EAE5] bg-white py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div
            id="walkthroughs"
            className="flex flex-col justify-between rounded-2xl border border-[#E7EAE5] bg-[#F7F8F5] p-8"
          >
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#153C32] shadow-sm">
                <PlayCircle className="h-3.5 w-3.5 text-[#B99A62]" aria-hidden="true" />
                3D Walk Through
              </span>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[#202622]">
                Architectural 3D Walkthroughs
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#737B75]">
                Experience spatial proportions, daylighting, and exterior-to-interior transitions before construction begins. Dedicated walkthrough media is in studio curation and available on custom request.
              </p>
            </div>
            <div className="mt-6">
              <Link
                href="/3d-walkthroughs"
                className="inline-flex items-center gap-2 rounded-xl border border-[#153C32] bg-white px-4 py-2.5 text-xs font-semibold text-[#153C32] transition hover:bg-[#153C32] hover:text-white"
              >
                Explore 3D Walkthroughs
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div
            id="models"
            className="flex flex-col justify-between rounded-2xl border border-[#E7EAE5] bg-[#F7F8F5] p-8"
          >
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#153C32] shadow-sm">
                <Box className="h-3.5 w-3.5 text-[#B99A62]" aria-hidden="true" />
                3D Models
              </span>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[#202622]">
                3D Architectural Models &amp; CAD Assets
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#737B75]">
                Inspect supported DWG/CAD deliverables and structural sets inside each package. Dedicated interactive 3D model galleries are coming soon—explore ready-made packages or request custom modeling.
              </p>
            </div>
            <div className="mt-6">
              <Link
                href="/3d-models"
                className="inline-flex items-center gap-2 rounded-xl border border-[#153C32] bg-white px-4 py-2.5 text-xs font-semibold text-[#153C32] transition hover:bg-[#153C32] hover:text-white"
              >
                Explore 3D Models &amp; CAD
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Interactive House Construction Cost Estimator */}
      <section
        id="cost-estimator"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B99A62]">
              Construction Planning
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#202622] sm:text-3xl">
              House Construction Cost Estimator
            </h2>
            <p className="mt-1 text-sm text-[#737B75]">
              Calculate an indicative residential construction budget for your
              Indian plot using configurable baseline rates.
            </p>
          </div>
          <Link
            href="/cost-estimator"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#153C32] hover:underline"
          >
            Open Dedicated Estimator
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <ConstructionCostEstimator showFullPageLink />
      </section>

      {/* 8. Why Choose DesignKardo */}
      <section className="border-y border-[#E7EAE5] bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#B99A62]">
            Studio Process
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#202622]">
            Why Choose DesignKardo
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] p-6"
              >
                <span className="text-xs font-semibold tracking-widest text-[#B99A62]">
                  {item.step}
                </span>
                <h3 className="mt-2 text-base font-semibold text-[#202622]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#737B75]">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Custom Architecture & Interior Design CTA */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#E7EAE5] bg-white p-8 shadow-sm md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#153C32]">
              <Sparkles className="h-3.5 w-3.5 text-[#B99A62]" aria-hidden="true" />
              Bespoke Studio Services
            </span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#202622]">
              Need Custom Architecture or Interior Design?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#737B75]">
              Have a corner plot, irregular dimensions, or bespoke space
              requirements? Explore DesignKardo&apos;s custom architectural and
              interior design studio services.
            </p>
          </div>
          <Link
            href="/custom-design"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#153C32] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#102E26]"
          >
            Explore Custom Design
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {/* 10. FAQs */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-semibold tracking-tight text-[#202622]">
          Frequently Asked Questions
        </h2>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {HOME_FAQS.map((faq) => (
            <div
              key={faq.q}
              className="rounded-xl border border-[#E7EAE5] bg-white p-6"
            >
              <h3 className="flex items-start gap-2 text-sm font-semibold text-[#202622]">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#153C32]"
                  aria-hidden="true"
                />
                {faq.q}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#737B75]">
                {faq.a}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
