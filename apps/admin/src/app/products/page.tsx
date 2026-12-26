"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Edit3, Eye, Globe, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import { adminApi, ApiError } from "@/lib/api-client";
import { formatInrFromPaise, formatUtcDate } from "@/lib/format";

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [queryTerm, setQueryTerm] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => adminApi.categories.list(),
  });

  const productsQuery = useQuery({
    queryKey: ["admin", "products", page, queryTerm, categorySlug],
    queryFn: () =>
      adminApi.products.list({
        page,
        limit: 10,
        q: queryTerm || undefined,
        categorySlug: categorySlug || undefined,
      }),
  });

  const lifecycleMutation = useMutation({
    mutationFn: async ({
      id,
      action,
    }: {
      id: string;
      action: "publish" | "unpublish" | "archive";
    }) => {
      if (action === "publish") return adminApi.products.publish(id);
      if (action === "unpublish") return adminApi.products.unpublish(id);
      return adminApi.products.archive(id);
    },
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    },
    onError: (err) => {
      setActionError(
        err instanceof ApiError ? err.message : "Action failed",
      );
    },
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setQueryTerm(searchInput.trim());
  };

  const data = productsQuery.data;

  return (
    <AdminShell
      title="Products"
      breadcrumbs={[{ label: "Products" }]}
      actions={
        <Link
          href="/products/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-stone-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Product
        </Link>
      }
    >
      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      <search>
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <label htmlFor="product-search" className="sr-only">
              Search products
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400"
              aria-hidden="true"
            />
            <input
              id="product-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by title, style, or summary…"
              className="w-full rounded-lg border border-stone-300 py-2 pl-9 pr-3 text-sm focus:border-stone-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="category-filter"
              value={categorySlug}
              onChange={(e) => {
                setPage(1);
                setCategorySlug(e.target.value);
              }}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-stone-900 focus:outline-none sm:w-52"
            >
              <option value="">All Categories</option>
              {(categoriesQuery.data ?? []).map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="rounded-lg border border-stone-300 bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800"
          >
            Search
          </button>
        </form>
      </search>

      <div
        tabIndex={0}
        role="region"
        aria-label="Architectural products table"
        className="dk-table-wrapper rounded-xl border border-stone-200 bg-white"
      >
        {productsQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-stone-500">
            Loading products…
          </div>
        ) : productsQuery.isError ? (
          <div className="p-8 text-center text-sm text-red-600">
            Failed to load products.
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-10 text-center text-sm text-stone-500">
            No architectural products found. Create your first package to get started.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Assets</th>
                <th className="px-4 py-3 font-medium">Updated</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {data.items.map((product) => (
                <tr key={product.id} className="hover:bg-stone-50/70">
                  <th scope="row" className="px-4 py-3 font-medium text-stone-900">
                    <div>{product.title}</div>
                    <div className="text-xs font-normal text-stone-500">
                      /{product.slug}
                    </div>
                  </th>
                  <td className="px-4 py-3 text-stone-600">
                    {product.category?.name ?? "Uncategorized"}
                  </td>
                  <td className="px-4 py-3 font-medium text-stone-900">
                    {formatInrFromPaise(product.pricePaise)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={product.status} />
                  </td>
                  <td className="px-4 py-3 text-stone-600">
                    {product._count?.assets ?? 0}
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-500">
                    {formatUtcDate(product.updatedAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={`/products/${product.id}`}
                        className="inline-flex items-center gap-1 rounded border border-stone-200 px-2 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Link>
                      <Link
                        href={`/products/${product.id}/preview`}
                        className="inline-flex items-center gap-1 rounded border border-stone-200 px-2 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Preview
                      </Link>
                      {product.status === "DRAFT" ? (
                        <button
                          type="button"
                          onClick={() =>
                            lifecycleMutation.mutate({
                              id: product.id,
                              action: "publish",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded bg-stone-900 px-2 py-1 text-xs font-medium text-white hover:bg-stone-800"
                        >
                          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                          Publish
                        </button>
                      ) : product.status === "PUBLISHED" ? (
                        <button
                          type="button"
                          onClick={() =>
                            lifecycleMutation.mutate({
                              id: product.id,
                              action: "unpublish",
                            })
                          }
                          className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                        >
                          Unpublish
                        </button>
                      ) : null}
                      {product.status !== "ARCHIVED" && (
                        <button
                          type="button"
                          aria-label={`Archive ${product.title}`}
                          onClick={() =>
                            lifecycleMutation.mutate({
                              id: product.id,
                              action: "archive",
                            })
                          }
                          className="rounded border border-stone-200 p-1 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-stone-600">
          <span>
            Page {data.page} of {data.totalPages} ({data.total} total)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

function StatusBadge({ status }: { status: "DRAFT" | "PUBLISHED" | "ARCHIVED" }) {
  const styles =
    status === "PUBLISHED"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : status === "DRAFT"
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : "bg-stone-100 text-stone-600 border-stone-200";
  return (
    <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium ${styles}`}>
      {status}
    </span>
  );
}
