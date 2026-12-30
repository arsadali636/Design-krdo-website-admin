"use client";

import type { PublicProductCategoryDto } from "@designkardo/shared-types";
import { SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

export interface FilterValues {
  q?: string;
  categorySlug?: string;
  minPlotArea?: string;
  maxPlotArea?: string;
  floors?: string;
  bedrooms?: string;
  facing?: string;
  maxPriceInr?: string;
  sort?: string;
  vastuCompliant?: string;
}

export function HousePlansFilterPanel({
  categories,
  values,
  activeFilterCount,
}: {
  categories: PublicProductCategoryDto[];
  values: FilterValues;
  activeFilterCount: number;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <aside className="lg:col-span-3">
      {/* Mobile Filter Toggle */}
      <div className="mb-3 flex items-center justify-between lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-expanded={mobileOpen}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E7EAE5] bg-white px-4 py-2 text-sm font-semibold text-[#202622] shadow-sm transition hover:border-[#8FA99A]"
        >
          <SlidersHorizontal className="h-4 w-4 text-[#153C32]" aria-hidden="true" />
          <span>Filter Designs</span>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-[#153C32] px-2 py-0.5 text-[11px] font-semibold text-white">
              {activeFilterCount}
            </span>
          )}
        </button>
        {activeFilterCount > 0 && (
          <Link
            href="/house-plans"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#153C32] underline"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear all
          </Link>
        )}
      </div>

      {/* Filter Form (Always visible on lg+, toggleable on mobile) */}
      <div className={`${mobileOpen ? "block" : "hidden"} lg:block`}>
        <search>
          <form
            action="/house-plans"
            method="GET"
            className="space-y-4 rounded-xl border border-[#E7EAE5] bg-white p-5 shadow-sm lg:sticky lg:top-24"
          >
            <div className="flex items-center justify-between border-b border-[#E7EAE5] pb-3">
              <h2 className="text-sm font-semibold text-[#202622]">
                Filter Designs
              </h2>
              {activeFilterCount > 0 && (
                <Link
                  href="/house-plans"
                  className="text-xs font-medium text-[#153C32] hover:underline"
                >
                  Reset ({activeFilterCount})
                </Link>
              )}
            </div>

            <div>
              <label
                htmlFor="f-q"
                className="block text-xs font-medium text-[#202622]"
              >
                Keyword
              </label>
              <input
                id="f-q"
                name="q"
                type="search"
                defaultValue={values.q ?? ""}
                placeholder="Duplex, contemporary…"
                className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-3 py-2 text-sm text-[#202622] placeholder:text-[#737B75]"
              />
            </div>

            <div>
              <label
                htmlFor="f-cat"
                className="block text-xs font-medium text-[#202622]"
              >
                Category
              </label>
              <select
                id="f-cat"
                name="categorySlug"
                defaultValue={values.categorySlug ?? ""}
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

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="f-min-area"
                  className="block text-xs font-medium text-[#202622]"
                >
                  Min Plot (sq ft)
                </label>
                <input
                  id="f-min-area"
                  name="minPlotArea"
                  type="number"
                  defaultValue={values.minPlotArea ?? ""}
                  className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-2.5 py-2 text-sm text-[#202622]"
                />
              </div>
              <div>
                <label
                  htmlFor="f-max-area"
                  className="block text-xs font-medium text-[#202622]"
                >
                  Max Plot (sq ft)
                </label>
                <input
                  id="f-max-area"
                  name="maxPlotArea"
                  type="number"
                  defaultValue={values.maxPlotArea ?? ""}
                  className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-2.5 py-2 text-sm text-[#202622]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="f-beds"
                  className="block text-xs font-medium text-[#202622]"
                >
                  Bedrooms
                </label>
                <input
                  id="f-beds"
                  name="bedrooms"
                  type="number"
                  min={0}
                  defaultValue={values.bedrooms ?? ""}
                  className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-2.5 py-2 text-sm text-[#202622]"
                />
              </div>
              <div>
                <label
                  htmlFor="f-floors"
                  className="block text-xs font-medium text-[#202622]"
                >
                  Floors
                </label>
                <input
                  id="f-floors"
                  name="floors"
                  type="number"
                  min={1}
                  defaultValue={values.floors ?? ""}
                  className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-2.5 py-2 text-sm text-[#202622]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="f-facing"
                className="block text-xs font-medium text-[#202622]"
              >
                Facing
              </label>
              <select
                id="f-facing"
                name="facing"
                defaultValue={values.facing ?? ""}
                className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-3 py-2 text-sm text-[#202622]"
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
              <label
                htmlFor="f-budget"
                className="block text-xs font-medium text-[#202622]"
              >
                Max Budget (INR ₹)
              </label>
              <input
                id="f-budget"
                name="maxPriceInr"
                type="number"
                min={1}
                defaultValue={values.maxPriceInr ?? ""}
                placeholder="e.g. 10000"
                className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-3 py-2 text-sm text-[#202622] placeholder:text-[#737B75]"
              />
            </div>

            <div>
              <label
                htmlFor="f-sort"
                className="block text-xs font-medium text-[#202622]"
              >
                Sort By
              </label>
              <select
                id="f-sort"
                name="sort"
                defaultValue={values.sort ?? "latest"}
                className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-3 py-2 text-sm text-[#202622]"
              >
                <option value="latest">Latest Published</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="area_desc">Plot Area: Largest First</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[#202622]">
              <input
                type="checkbox"
                name="vastuCompliant"
                value="true"
                defaultChecked={values.vastuCompliant === "true"}
                className="h-4 w-4 rounded border-[#E7EAE5] text-[#153C32] accent-[#153C32]"
              />
              Vastu Compliant Only
            </label>

            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-[#153C32] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#102E26]"
              >
                Apply Filters
              </button>
              <Link
                href="/house-plans"
                className="rounded-lg border border-[#E7EAE5] px-3 py-2.5 text-xs font-medium text-[#202622] transition hover:bg-[#F7F8F5]"
              >
                Reset
              </Link>
            </div>
          </form>
        </search>
      </div>
    </aside>
  );
}
