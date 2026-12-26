import type { Metadata } from "next";
import Link from "next/link";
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
      vastuCompliant:
        sp.vastuCompliant === "true" ? true : undefined,
      maxPricePaise: sp.maxPriceInr
        ? Math.round(Number(sp.maxPriceInr) * 100)
        : undefined,
      sort: validSort,
    }),
  ]);

  const categories =
    categoriesRes.status === "fulfilled" ? categoriesRes.value : [];
  const catalog =
    productsRes.status === "fulfilled" ? productsRes.value : null;

  const items = catalog?.items ?? [];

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
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-stone-200 pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
          House Plans &amp; Architectural Packages
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          Filter ready-made residential designs with 3D exterior elevations and full technical deliverables.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Filter Sidebar */}
        <aside className="lg:col-span-3">
          <search>
            <form
              action="/house-plans"
              method="GET"
              className="space-y-4 rounded-lg border border-stone-200 bg-white p-5"
            >
              <h2 className="text-sm font-semibold text-stone-900">
                Filter Designs
              </h2>

              <div>
                <label htmlFor="f-q" className="block text-xs font-medium text-stone-700">
                  Keyword
                </label>
                <input
                  id="f-q"
                  name="q"
                  type="search"
                  defaultValue={sp.q ?? ""}
                  placeholder="Duplex, contemporary…"
                  className="mt-1 w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="f-cat" className="block text-xs font-medium text-stone-700">
                  Category
                </label>
                <select
                  id="f-cat"
                  name="categorySlug"
                  defaultValue={sp.categorySlug ?? ""}
                  className="mt-1 w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="f-min-area" className="block text-xs font-medium text-stone-700">
                    Min Plot (sq ft)
                  </label>
                  <input
                    id="f-min-area"
                    name="minPlotArea"
                    type="number"
                    defaultValue={sp.minPlotArea ?? ""}
                    className="mt-1 w-full rounded border border-stone-300 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="f-max-area" className="block text-xs font-medium text-stone-700">
                    Max Plot (sq ft)
                  </label>
                  <input
                    id="f-max-area"
                    name="maxPlotArea"
                    type="number"
                    defaultValue={sp.maxPlotArea ?? ""}
                    className="mt-1 w-full rounded border border-stone-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="f-beds" className="block text-xs font-medium text-stone-700">
                    Bedrooms
                  </label>
                  <input
                    id="f-beds"
                    name="bedrooms"
                    type="number"
                    min={0}
                    defaultValue={sp.bedrooms ?? ""}
                    className="mt-1 w-full rounded border border-stone-300 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="f-floors" className="block text-xs font-medium text-stone-700">
                    Floors
                  </label>
                  <input
                    id="f-floors"
                    name="floors"
                    type="number"
                    min={1}
                    defaultValue={sp.floors ?? ""}
                    className="mt-1 w-full rounded border border-stone-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="f-facing" className="block text-xs font-medium text-stone-700">
                  Facing
                </label>
                <select
                  id="f-facing"
                  name="facing"
                  defaultValue={sp.facing ?? ""}
                  className="mt-1 w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Any Facing</option>
                  {["East", "West", "North", "South", "North-East"].map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="f-budget" className="block text-xs font-medium text-stone-700">
                  Max Budget (INR ₹)
                </label>
                <input
                  id="f-budget"
                  name="maxPriceInr"
                  type="number"
                  min={1}
                  defaultValue={sp.maxPriceInr ?? ""}
                  placeholder="e.g. 10000"
                  className="mt-1 w-full rounded border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="f-sort" className="block text-xs font-medium text-stone-700">
                  Sort By
                </label>
                <select
                  id="f-sort"
                  name="sort"
                  defaultValue={sp.sort ?? "latest"}
                  className="mt-1 w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="latest">Latest Published</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="area_desc">Plot Area: Largest First</option>
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
                <input
                  type="checkbox"
                  name="vastuCompliant"
                  value="true"
                  defaultChecked={sp.vastuCompliant === "true"}
                  className="h-4 w-4 rounded border-stone-300"
                />
                Vastu Compliant Only
              </label>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-stone-900 px-3 py-2 text-xs font-medium text-white hover:bg-stone-800"
                >
                  Apply Filters
                </button>
                <Link
                  href="/house-plans"
                  className="rounded-lg border border-stone-300 px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
                >
                  Reset
                </Link>
              </div>
            </form>
          </search>
        </aside>

        {/* Results */}
        <section className="lg:col-span-9">
          {productsRes.status === "rejected" ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
              Unable to load architectural packages right now. Please try again later.
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-stone-200 bg-white p-12 text-center text-sm text-stone-600">
              No published house plans match your selected filters.
            </div>
          ) : (
            <>
              <p className="mb-4 text-xs text-stone-500">
                Showing {items.length} of {catalog?.total ?? items.length} design(s)
              </p>
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {catalog && catalog.totalPages > 1 && (
                <div className="mt-8 flex items-center justify-between border-t border-stone-200 pt-4 text-sm">
                  <span className="text-stone-600">
                    Page {catalog.page} of {catalog.totalPages}
                  </span>
                  <div className="flex gap-2">
                    {catalog.page > 1 && (
                      <Link
                        href={buildPageHref(catalog.page - 1)}
                        className="rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium"
                      >
                        Previous
                      </Link>
                    )}
                    {catalog.page < catalog.totalPages && (
                      <Link
                        href={buildPageHref(catalog.page + 1)}
                        className="rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium"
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
    </main>
  );
}
