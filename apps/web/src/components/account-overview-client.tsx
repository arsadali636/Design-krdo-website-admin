"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { AccountShell } from "@/components/account-shell";
import { webApi } from "@/lib/api-client";
import { formatInrFromPaise, formatUtcDate } from "@/lib/format";

export function AccountOverviewClient() {
  const purchasesQuery = useQuery({
    queryKey: ["web", "purchases"],
    queryFn: () => webApi.purchases.list(),
  });

  const ordersQuery = useQuery({
    queryKey: ["web", "orders"],
    queryFn: () => webApi.orders.listMine(),
  });

  const downloadsQuery = useQuery({
    queryKey: ["web", "downloads"],
    queryFn: () => webApi.purchases.listDownloadHistory(),
  });

  const purchases = purchasesQuery.data ?? [];
  const orders = ordersQuery.data ?? [];
  const downloads = downloadsQuery.data ?? [];

  return (
    <AccountShell title="Account Overview">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-stone-200 bg-white p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
            Purchased Packages
          </p>
          <p className="mt-2 text-2xl font-semibold text-stone-900">
            {purchasesQuery.isLoading ? "…" : purchases.length}
          </p>
        </div>
        <div className="rounded-lg border border-stone-200 bg-white p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
            Orders Placed
          </p>
          <p className="mt-2 text-2xl font-semibold text-stone-900">
            {ordersQuery.isLoading ? "…" : orders.length}
          </p>
        </div>
        <div className="rounded-lg border border-stone-200 bg-white p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-stone-500">
            Files Downloaded
          </p>
          <p className="mt-2 text-2xl font-semibold text-stone-900">
            {downloadsQuery.isLoading ? "…" : downloads.length}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-stone-200 bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-stone-900">
            Recent Orders
          </h2>
          <Link href="/account/purchases" className="text-xs font-medium text-stone-700 underline">
            Go to My Purchases
          </Link>
        </div>
        {orders.length === 0 ? (
          <p className="text-sm text-stone-500">No orders placed yet.</p>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {orders.slice(0, 5).map((ord) => (
              <li key={ord.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-stone-900">{ord.orderNumber}</p>
                  <p className="text-xs text-stone-500">
                    {formatUtcDate(ord.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium text-stone-900">
                    {formatInrFromPaise(ord.totalPaise)}
                  </p>
                  <p className="text-xs text-stone-500">{ord.status}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AccountShell>
  );
}
