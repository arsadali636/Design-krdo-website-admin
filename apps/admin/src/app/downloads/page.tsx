"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import { adminApi } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

export default function AdminDownloadsAuditPage() {
  const [customerFilter, setCustomerFilter] = useState("");
  const [productFilter, setProductFilter] = useState("");

  const auditQuery = useQuery({
    queryKey: ["admin", "downloads", "audit"],
    queryFn: () => adminApi.downloads.listAudit(),
  });

  const rows = (auditQuery.data ?? []).filter((row) => {
    const matchCustomer =
      !customerFilter ||
      row.user.email.toLowerCase().includes(customerFilter.toLowerCase()) ||
      row.user.name.toLowerCase().includes(customerFilter.toLowerCase());
    const matchProduct =
      !productFilter ||
      row.product.title.toLowerCase().includes(productFilter.toLowerCase());
    return matchCustomer && matchProduct;
  });

  return (
    <AdminShell title="Download Audit Logs" breadcrumbs={[{ label: "Downloads" }]}>
      <search className="grid gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-2">
        <div>
          <label htmlFor="dl-customer-filter" className="block text-xs font-medium text-stone-600">
            Filter by Customer
          </label>
          <input
            id="dl-customer-filter"
            type="search"
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
            placeholder="Name or email…"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor="dl-product-filter" className="block text-xs font-medium text-stone-600">
            Filter by Product
          </label>
          <input
            id="dl-product-filter"
            type="search"
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            placeholder="Product title…"
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
        </div>
      </search>

      <div className="dk-table-wrapper rounded-xl border border-stone-200 bg-white">
        {auditQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-stone-500">Loading download logs…</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-stone-500">
            No download audit records match your filters.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">File</th>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">IP Address</th>
                <th className="px-4 py-3 font-medium">Downloaded At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row" className="px-4 py-3 font-medium text-stone-900">
                    <div>{row.asset.title}</div>
                    <div className="text-xs font-normal text-stone-500">
                      {row.asset.originalFileName}
                    </div>
                  </th>
                  <td className="px-4 py-3 text-stone-700">{row.product.title}</td>
                  <td className="px-4 py-3">
                    <div className="text-stone-900">{row.user.name}</div>
                    <div className="text-xs text-stone-500">{row.user.email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-500">
                    {row.ipAddress ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-500">
                    {formatUtcDate(row.downloadedAt)}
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
