"use client";

import { useQuery } from "@tanstack/react-query";
import { Eye, X } from "lucide-react";
import { useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import { adminApi, type AdminOrderRecord } from "@/lib/api-client";
import { formatInrFromPaise, formatUtcDate } from "@/lib/format";

export default function AdminOrdersPage() {
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRecord | null>(null);

  const ordersQuery = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: () => adminApi.orders.listAdmin(),
  });

  const orders = ordersQuery.data ?? [];

  return (
    <AdminShell title="Orders" breadcrumbs={[{ label: "Orders" }]}>
      <div className="rounded-lg border border-stone-200 bg-stone-100/70 px-4 py-2.5 text-xs text-stone-600">
        Payment gateway integration (Razorpay) is deferred to Phase B. Orders cannot be manually marked as PAID from the dashboard.
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Customer orders table"
        className="dk-table-wrapper rounded-xl border border-stone-200 bg-white"
      >
        {ordersQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-stone-500">Loading orders…</div>
        ) : ordersQuery.isError ? (
          <div className="p-8 text-center text-sm text-red-600">Failed to load orders.</div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-stone-500">No orders placed yet.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">Order #</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Order Status</th>
                <th className="px-4 py-3 font-medium">Payment Status</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 text-right font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {orders.map((order) => {
                const latestAttempt = order.paymentAttempts[0];
                return (
                  <tr key={order.id} className="hover:bg-stone-50/70">
                    <th scope="row" className="px-4 py-3 font-medium text-stone-900">
                      {order.orderNumber}
                    </th>
                    <td className="px-4 py-3">
                      <div className="text-stone-900">{order.user.name}</div>
                      <div className="text-xs text-stone-500">{order.user.email}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-stone-900">
                      {formatInrFromPaise(order.totalPaise)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full border border-stone-200 bg-stone-50 px-2 py-0.5 text-xs font-medium text-stone-700">
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {latestAttempt ? `${latestAttempt.provider}: ${latestAttempt.status}` : "UNINITIATED"}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-500">
                      {formatUtcDate(order.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="inline-flex items-center gap-1 rounded border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {selectedOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3">
              <h2 id="order-modal-title" className="text-base font-semibold text-stone-900">
                Order {selectedOrder.orderNumber}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="rounded p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <p>
                <span className="font-medium text-stone-700">Customer:</span>{" "}
                {selectedOrder.user.name} ({selectedOrder.user.email})
              </p>
              <p>
                <span className="font-medium text-stone-700">Order Status:</span>{" "}
                {selectedOrder.status}
              </p>
              <p>
                <span className="font-medium text-stone-700">Total:</span>{" "}
                {formatInrFromPaise(selectedOrder.totalPaise)}
              </p>
              <div>
                <h3 className="mb-1.5 font-medium text-stone-700">Line Items</h3>
                <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
                  {selectedOrder.items.map((item) => (
                    <li key={item.id} className="flex justify-between px-3 py-2 text-xs">
                      <span>{item.productTitleSnapshot}</span>
                      <span className="font-medium">
                        {formatInrFromPaise(item.unitPricePaise)} × {item.quantity}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
