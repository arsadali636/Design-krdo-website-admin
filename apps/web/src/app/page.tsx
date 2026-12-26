import type { Metadata } from "next";
import { ArrowRight, CheckCircle2, Compass, FileCode2, Layers, Search } from "lucide-react";
import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { webApi } from "@/lib/api-client";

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
      "Once your order is confirmed, unlock your categorized project library with authorized private downloads anytime from your account.",
  },
];

const HOME_FAQS = [
  {
    q: "What files are included in a DesignKardo architectural package?",
    a: "Each package clearly lists its included deliverables before purchase, which may cover 3D exterior elevations, interior renders, floor plans, furniture layouts, working drawings, electrical layouts, RCP, structural drawings, and PDF/DWG files.",
  },
  {
    q: "Are the plans tailored for Indian plot sizes and Vastu?",
    a: "Yes. Every DesignKardo design specifies plot width/length in feet, built-up area in sq ft, facing direction, and whether the layout is Vastu compliant.",
  },
  {
    q: "Can I request custom architectural or interior modifications?",
    a: "Yes — visit our Custom Design studio page to review our architecture and interior planning services.",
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
    categoriesResult.status === "rejected" && productsResult.status === "rejected";

  return (
    <main>
      {/* Hero */}
      <section className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-700">
              Architectural Studio &amp; Marketplace · India
            </p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl">
              Execution-ready house plans, 3D elevations &amp; working drawings.
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-stone-600">
              Designed by DesignKardo&apos;s in-house architects. Browse ready-made residential packages complete with floor plans, electrical layouts, structural sets, PDFs, and DWG files.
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
                    className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-stone-400"
                    aria-hidden="true"
                  />
                  <input
                    id="hero-search"
                    name="q"
                    type="search"
                    placeholder="Search 30x40 duplex, East facing, contemporary villa…"
                    className="w-full rounded-lg border border-stone-300 bg-white py-3 pl-11 pr-4 text-base text-stone-900 placeholder:text-stone-400"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-stone-900 px-6 py-3 text-sm font-medium text-white transition hover:bg-stone-800"
                >
                  Explore Plans
                </button>
              </form>
            </search>
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="border-b border-stone-200 bg-stone-50 py-10">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-3 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3">
            <Layers className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-stone-900">Complete Drawing Sets</h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                Architectural floor plans, working drawings, electrical, RCP, and structural details organized by category.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Compass className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-stone-900">Indian Plot &amp; Vastu Specs</h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                Clear plot dimensions in feet, built-up area in sq ft, facing orientation, and Vastu compliance.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <FileCode2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-stone-900">PDF &amp; Editable DWG</h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                Verified project files stored securely and delivered directly through your DesignKardo purchase library.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Categories */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
              Architectural Categories
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Browse designs curated by residential typology.
            </p>
          </div>
          <Link
            href="/house-plans"
            className="inline-flex items-center gap-1 text-sm font-medium text-stone-800 hover:underline"
          >
            All Plans <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {categories.length === 0 ? (
          <p className="mt-6 rounded-lg border border-stone-200 bg-white p-6 text-sm text-stone-500">
            {apiUnavailable
              ? "Unable to connect to catalog API right now."
              : "No categories published yet."}
          </p>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/house-plans?categorySlug=${encodeURIComponent(cat.slug)}`}
                className="rounded-lg border border-stone-200 bg-white p-5 transition hover:border-stone-400"
              >
                <h3 className="font-semibold text-stone-900">{cat.name}</h3>
                {cat.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-stone-600">
                    {cat.description}
                  </p>
                )}
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Latest Architectural Designs */}
      <section className="border-t border-stone-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
                Latest Architectural Packages
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                Published ready-made designs with 3D exterior elevations and full technical deliverables.
              </p>
            </div>
            <Link
              href="/house-plans"
              className="inline-flex items-center gap-1 text-sm font-medium text-stone-800 hover:underline"
            >
              Browse Catalog <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {products.length === 0 ? (
            <div className="mt-8 rounded-lg border border-stone-200 bg-stone-50 p-10 text-center text-sm text-stone-600">
              {apiUnavailable
                ? "Catalog service is currently unavailable. Please try again shortly."
                : "No architectural packages have been published yet. Check back soon."}
            </div>
          ) : (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How DesignKardo Works */}
      <section className="border-t border-stone-200 bg-stone-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
            How DesignKardo Works
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="rounded-lg border border-stone-200 bg-white p-6"
              >
                <span className="text-xs font-semibold tracking-widest text-stone-400">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-base font-semibold text-stone-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Custom Design CTA */}
      <section className="border-t border-stone-200 bg-stone-900 py-16 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Need a bespoke residence or interior design?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-300">
              Our in-house architects and interior designers craft custom house plans, 3D elevations, and turnkey interior packages tailored to your exact site.
            </p>
          </div>
          <Link
            href="/custom-design"
            className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-medium text-stone-900 transition hover:bg-stone-100"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Explore Custom Services
          </Link>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-semibold tracking-tight text-stone-900">
          Frequently Asked Questions
        </h2>
        <div className="mt-6 space-y-3">
          {HOME_FAQS.map((faq) => (
            <details
              key={faq.q}
              className="rounded-lg border border-stone-200 bg-white px-5 py-4"
            >
              <summary className="cursor-pointer text-sm font-semibold text-stone-900">
                {faq.q}
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                {faq.a}
              </p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
