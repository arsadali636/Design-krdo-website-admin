"use client";

import { useQuery } from "@tanstack/react-query";
import { AccountShell } from "@/components/account-shell";
import { webApi } from "@/lib/api-client";
import { formatUtcDate } from "@/lib/format";

export function AccountDownloadsClient() {
  const historyQuery = useQuery({
    queryKey: ["web", "downloads"],
    queryFn: () => webApi.purchases.listDownloadHistory(),
  });

  const rows = historyQuery.data ?? [];

  return (
    <AccountShell title="Download History">
      <div className="overflow-x-auto rounded-lg border border-stone-200 bg-white">
        {historyQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-stone-500">
            Loading download history…
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-stone-500">
            No file downloads recorded yet.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-4 py-3 font-medium">File</th>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Downloaded At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row" className="px-4 py-3 font-medium text-stone-900">
                    <div>{row.assetTitle}</div>
                    <div className="text-xs font-normal text-stone-500">
                      {row.originalFileName}
                    </div>
                  </th>
                  <td className="px-4 py-3 text-stone-700">{row.productTitle}</td>
                  <td className="px-4 py-3 text-xs text-stone-500">
                    {formatUtcDate(row.downloadedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AccountShell>
  );
}
