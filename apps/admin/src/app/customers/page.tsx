"use client";

import { useQuery } from "@tanstack/react-query";
import { AdminShell } from "@/components/admin-shell";
import { adminApi } from "@/lib/api-client";
import { formatInrFromPaise, formatUtcDate } from "@/lib/format";

export default function AdminCustomersPage() {
  const ordersQuery = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: () => adminApi.orders.listAdmin(),
  });

  const orders = ordersQuery.data ?? [];
  const customerMap = new Map<
    string,
    {
      id: string;
      name: string;
      email: string;
      orderCount: number;
      lastOrderAt: string;
      totalOrderedPaise: number;
    }
  >();

  for (const order of orders) {
    const existing = customerMap.get(order.user.id);
    if (!existing) {
      customerMap.set(order.user.id, {
        id: order.user.id,
        name: order.user.name,
        email: order.user.email,
        orderCount: 1,
        lastOrderAt: order.createdAt,
        totalOrderedPaise: order.totalPaise,
      });
    } else {
      existing.orderCount += 1;
      existing.totalOrderedPaise += order.totalPaise;
    }
  }

  const customers = Array.from(customerMap.values());

  return (
    <AdminShell title="Customers" breadcrumbs={[{ label: "Customers" }]}>
      <div className="rounded-lg border border-stone-200 bg-stone-100/70 px-4 py-2.5 text-xs text-stone-600">
        Showing customers derived from real order records. Full user directory &amp; account management endpoints are scheduled for a later phase.
      </div>

      <div className="dk-table-wrapper rounded-xl border border-stone-200 bg-white">
        {ordersQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-stone-500">Loading customers…</div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center text-sm text-stone-500">
            No customer order activity recorded yet.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Orders</th>
                <th className="px-4 py-3 font-medium">Order Volume</th>
                <th className="px-4 py-3 font-medium">Latest Order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {customers.map((c) => (
                <tr key={c.id}>
                  <th scope="row" className="px-4 py-3 font-medium text-stone-900">
                    {c.name}
                  </th>
                  <td className="px-4 py-3 text-stone-600">{c.email}</td>
                  <td className="px-4 py-3 text-stone-600">{c.orderCount}</td>
                  <td className="px-4 py-3 font-medium text-stone-900">
                    {formatInrFromPaise(c.totalOrderedPaise)}
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-500">
                    {formatUtcDate(c.lastOrderAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AdminShell>
  );
}
