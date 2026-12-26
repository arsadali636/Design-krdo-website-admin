"use client";

import { useQuery } from "@tanstack/react-query";
import { Download, FileCheck2, Package, ShoppingBag, Users } from "lucide-react";
import Link from "next/link";
import { AdminShell } from "@/components/admin-shell";
import { adminApi } from "@/lib/api-client";
import { formatInrFromPaise, formatUtcDate } from "@/lib/format";

export default function AdminOverviewPage() {
  const productsQuery = useQuery({
    queryKey: ["admin", "products", "overview"],
    queryFn: () => adminApi.products.list({ page: 1, limit: 50 }),
  });

  const ordersQuery = useQuery({
    queryKey: ["admin", "orders", "overview"],
    queryFn: () => adminApi.orders.listAdmin(),
  });

  const downloadsQuery = useQuery({
    queryKey: ["admin", "downloads", "overview"],
    queryFn: () => adminApi.downloads.listAudit(),
  });

  const products = productsQuery.data?.items ?? [];
  const totalProducts = productsQuery.data?.total ?? 0;
  const publishedCount = products.filter((p) => p.status === "PUBLISHED").length;
  const draftCount = products.filter((p) => p.status === "DRAFT").length;

  const orders = ordersQuery.data ?? [];
  const uniqueCustomers = new Set(orders.map((o) => o.user.id)).size;
  const downloads = downloadsQuery.data ?? [];

  const isLoading =
    productsQuery.isLoading || ordersQuery.isLoading || downloadsQuery.isLoading;

  return (
    <AdminShell
      title="Overview"
      breadcrumbs={[{ label: "Overview" }]}
      actions={
        <Link
          href="/products/new"
          className="rounded-lg bg-stone-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-stone-800"
        >
          New Product
        </Link>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total Products"
          value={isLoading ? "…" : String(totalProducts)}
          icon={Package}
        />
        <StatCard
          label="Published"
          value={isLoading ? "…" : String(publishedCount)}
          icon={FileCheck2}
        />
        <StatCard
          label="Drafts"
          value={isLoading ? "…" : String(draftCount)}
          icon={Package}
        />
        <StatCard
          label="Orders"
          value={isLoading ? "…" : String(orders.length)}
          icon={ShoppingBag}
        />
        <StatCard
          label="Active Customers"
          value={isLoading ? "…" : String(uniqueCustomers)}
          icon={Users}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-stone-900">
              Recent Orders
            </h2>
            <Link href="/orders" className="text-xs font-medium text-stone-600 hover:text-stone-900">
              View all
            </Link>
          </div>
          {ordersQuery.isError ? (
            <p className="text-sm text-red-600">Failed to load orders.</p>
          ) : orders.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-500">
              No orders recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {orders.slice(0, 5).map((order) => (
                <li key={order.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-stone-900">{order.orderNumber}</p>
                    <p className="text-xs text-stone-500">{order.user.email}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-stone-900">
                      {formatInrFromPaise(order.totalPaise)}
                    </p>
                    <p className="text-xs text-stone-500">{order.status}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-stone-900">
              Recent Download Activity
            </h2>
            <Link href="/downloads" className="text-xs font-medium text-stone-600 hover:text-stone-900">
              View audit
            </Link>
          </div>
          {downloadsQuery.isError ? (
            <p className="text-sm text-red-600">Failed to load download audit.</p>
          ) : downloads.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-500">
              No customer downloads recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {downloads.slice(0, 5).map((dl) => (
                <li key={dl.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Download className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-stone-900">
                        {dl.asset.originalFileName}
                      </p>
                      <p className="truncate text-xs text-stone-500">
                        {dl.user.email} · {dl.product.title}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-stone-500">
                    {formatUtcDate(dl.downloadedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminShell>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex items-center justify-between text-stone-500">
        <span className="text-xs font-medium uppercase tracking-wider">{label}</span>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <p className="mt-2 text-2xl font-semibold text-stone-900">{value}</p>
    </div>
  );
}
