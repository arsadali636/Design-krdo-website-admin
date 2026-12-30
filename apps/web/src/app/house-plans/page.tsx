import type { Metadata } from "next";
import Link from "next/link";
import { HousePlansFilterPanel } from "@/components/house-plans-filter-panel";
import { ProductCard } from "@/components/product-card";
import { webApi } from "@/lib/api-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "House Plans & Architectural Packages",
  description:
    "Search and filter ready-made Indian house plans by plot size, bedrooms, floors, facing, Vastu compliance, and budget.",
  alternates: { canonical: "/house-plans" },
};

interface HousePlansSearchParams {
  page?: string;
  q?: string;
  categorySlug?: string;
  minPlotArea?: string;
  maxPlotArea?: string;
  floors?: string;
  bedrooms?: string;
  facing?: string;
  vastuCompliant?: string;
  maxPriceInr?: string;
  sort?: string;
}

export default async function HousePlansPage({
  searchParams,
}: {
  searchParams: Promise<HousePlansSearchParams>;
}) {
  const sp = await searchParams;
  const page = Number(sp.page) > 0 ? Number(sp.page) : 1;
  const validSort =
    sp.sort === "price_asc" || sp.sort === "price_desc" || sp.sort === "area_desc"
      ? sp.sort
      : "latest";

  const [categoriesRes, productsRes] = await Promise.allSettled([
    webApi.catalog.listCategories(),
    webApi.catalog.listProducts({
      page,
      limit: 12,
      q: sp.q?.trim() || undefined,
      categorySlug: sp.categorySlug || undefined,
      minPlotArea: sp.minPlotArea ? Number(sp.minPlotArea) : undefined,
      maxPlotArea: sp.maxPlotArea ? Number(sp.maxPlotArea) : undefined,
      floors: sp.floors ? Number(sp.floors) : undefined,
      bedrooms: sp.bedrooms ? Number(sp.bedrooms) : undefined,
      facing: sp.facing || undefined,
      vastuCompliant: sp.vastuCompliant === "true" ? true : undefined,
      maxPricePaise: sp.maxPriceInr
        ? Math.round(Number(sp.maxPriceInr) * 100)
        : undefined,
      sort: validSort,
    }),
  ]);

  const categories =
    categoriesRes.status === "fulfilled" ? categoriesRes.value : [];
  const catalog = productsRes.status === "fulfilled" ? productsRes.value : null;
  const items = catalog?.items ?? [];

  const activeFilterCount = [
    sp.q,
    sp.categorySlug,
    sp.minPlotArea,
    sp.maxPlotArea,
    sp.floors,
    sp.bedrooms,
    sp.facing,
    sp.vastuCompliant === "true" ? "true" : undefined,
    sp.maxPriceInr,
  ].filter(Boolean).length;

  const buildPageHref = (targetPage: number) => {
    const qp = new URLSearchParams();
    qp.set("page", String(targetPage));
    if (sp.q) qp.set("q", sp.q);
    if (sp.categorySlug) qp.set("categorySlug", sp.categorySlug);
    if (sp.minPlotArea) qp.set("minPlotArea", sp.minPlotArea);
    if (sp.maxPlotArea) qp.set("maxPlotArea", sp.maxPlotArea);
    if (sp.floors) qp.set("floors", sp.floors);
    if (sp.bedrooms) qp.set("bedrooms", sp.bedrooms);
    if (sp.facing) qp.set("facing", sp.facing);
    if (sp.vastuCompliant) qp.set("vastuCompliant", sp.vastuCompliant);
    if (sp.maxPriceInr) qp.set("maxPriceInr", sp.maxPriceInr);
    if (sp.sort) qp.set("sort", sp.sort);
    return `/house-plans?${qp.toString()}`;
  };

  return (
    <main>
      <section className="border-b border-[#E7EAE5] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B99A62]">
            Ready-Made Architectural Catalog
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#202622] sm:text-4xl">
            Floor Plans &amp; Architectural Packages
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#737B75]">
            Filter execution-ready residential designs with 3D exterior
            elevations, Indian plot dimensions, Vastu specifications, and full
            technical deliverables.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <HousePlansFilterPanel
            categories={categories}
            values={sp}
            activeFilterCount={activeFilterCount}
          />

          {/* Results */}
          <section className="lg:col-span-9">
            {productsRes.status === "rejected" ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
                Unable to load architectural packages right now. Please try
                again later.
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-xl border border-[#E7EAE5] bg-white p-12 text-center">
                <p className="text-sm font-medium text-[#202622]">
                  No published house plans match your selected filters.
                </p>
                <Link
                  href="/house-plans"
                  className="mt-4 inline-block rounded-lg bg-[#153C32] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#102E26]"
                >
                  Reset Filters
                </Link>
              </div>
            ) : (
              <>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#737B75]">
                    Showing{" "}
                    <span className="font-semibold text-[#202622]">
                      {items.length}
                    </span>{" "}
                    of{" "}
                    <span className="font-semibold text-[#202622]">
                      {catalog?.total ?? items.length}
                    </span>{" "}
                    architectural package(s)
                  </p>
                </div>

                <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                  {items.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {catalog && catalog.totalPages > 1 && (
                  <div className="mt-10 flex items-center justify-between border-t border-[#E7EAE5] pt-5 text-sm">
                    <span className="text-xs text-[#737B75]">
                      Page {catalog.page} of {catalog.totalPages}
                    </span>
                    <div className="flex gap-2">
                      {catalog.page > 1 && (
                        <Link
                          href={buildPageHref(catalog.page - 1)}
                          className="rounded-lg border border-[#E7EAE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#202622] transition hover:border-[#8FA99A]"
                        >
                          Previous
                        </Link>
                      )}
                      {catalog.page < catalog.totalPages && (
                        <Link
                          href={buildPageHref(catalog.page + 1)}
                          className="rounded-lg border border-[#E7EAE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#202622] transition hover:border-[#8FA99A]"
                        >
                          Next
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
