"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AccountShell } from "@/components/account-shell";
import { webApi, WebApiError } from "@/lib/api-client";
import { ASSET_CATEGORY_LABELS, formatFileSize } from "@/lib/format";

export function PurchasedLibraryClient({ productId }: { productId: string }) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const libraryQuery = useQuery({
    queryKey: ["web", "purchases", productId],
    queryFn: () => webApi.purchases.getLibrary(productId),
  });

  const handleDownload = async (assetId: string) => {
    setDownloadError(null);
    setDownloadingId(assetId);
    try {
      const signed = await webApi.purchases.requestDownload(productId, assetId);
      window.open(signed.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setDownloadError(
        err instanceof WebApiError
          ? err.message
          : "Unable to authorize file download.",
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const library = libraryQuery.data;

  return (
    <AccountShell title={library?.productTitle ?? "Project Download Library"}>
      <Link
        href="/account/purchases"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to My Purchases
      </Link>

      {downloadError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {downloadError}
        </div>
      )}

      {libraryQuery.isLoading ? (
        <div className="rounded-lg border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          Loading deliverables…
        </div>
      ) : libraryQuery.isError || !library ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          You do not have an active entitlement for this project or it could not be loaded.
        </div>
      ) : (
        <div className="space-y-6">
          {library.deliverableCategories.map((group) => (
            <section
              key={group.category}
              className="rounded-lg border border-stone-200 bg-white p-5"
            >
              <h2 className="text-base font-semibold text-stone-900">
                {ASSET_CATEGORY_LABELS[group.category]}
              </h2>
              <ul className="mt-3 divide-y divide-stone-100">
                {group.assets.map((asset) => (
                  <li
                    key={asset.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900">
                        {asset.title}
                      </p>
                      <p className="text-xs text-stone-500">
                        {asset.originalFileName} · {asset.fileExtension.toUpperCase()} ·{" "}
                        {formatFileSize(asset.fileSizeBytes)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!asset.downloadAvailable || downloadingId === asset.id}
                      onClick={() => void handleDownload(asset.id)}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      {downloadingId === asset.id ? "Authorizing…" : "Download"}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </AccountShell>
  );
}
