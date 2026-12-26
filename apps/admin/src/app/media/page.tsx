"use client";

import { useQuery } from "@tanstack/react-query";
import { FolderOpen } from "lucide-react";
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { adminApi } from "@/lib/api-client";

export default function AdminMediaLibraryPage() {
  const productsQuery = useQuery({
    queryKey: ["admin", "products", "media"],
    queryFn: () => adminApi.products.list({ page: 1, limit: 50 }),
  });

  const products = productsQuery.data?.items ?? [];

  return (
    <AdminShell title="Media & Deliverable Library" breadcrumbs={[{ label: "Media Library" }]}>
      <p className="text-sm text-stone-600">
        Assets are scoped per architectural product and stored in separate public preview and private deliverable buckets. Select a product below to manage its files.
      </p>

      {productsQuery.isLoading ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          Loading products…
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          No products found. Create a product first to upload 3D renders and CAD/PDF deliverables.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <div
              key={product.id}
              className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5"
            >
              <div>
                <h2 className="font-semibold text-stone-900">{product.title}</h2>
                <p className="mt-1 text-xs text-stone-500">
                  {product._count?.assets ?? 0} uploaded asset(s) · {product.status}
                </p>
              </div>
              <Link
                href={`/products/${product.id}?tab=assets`}
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100"
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                Open Asset Manager
              </Link>
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
