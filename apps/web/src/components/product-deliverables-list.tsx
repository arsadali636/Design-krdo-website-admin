"use client";

import type { PublicDeliverableCategoryGroupDto } from "@designkardo/shared-types";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Lock,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { webApi, WebApiError } from "@/lib/api-client";
import { useWebAuth } from "@/lib/auth-context";
import { ASSET_CATEGORY_LABELS, formatFileSize } from "@/lib/format";

export function ProductDeliverablesList({
  categories,
  productId,
}: {
  categories: PublicDeliverableCategoryGroupDto[];
  productId?: string;
}) {
  const { user } = useWebAuth();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [previewAsset, setPreviewAsset] = useState<{
    title: string;
    url: string;
  } | null>(null);

  useEffect(() => {
    if (!previewAsset) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPreviewAsset(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewAsset]);

  // Only query backend library when user is authenticated and productId is supplied.
  // Backend enforces 401/403 if no active entitlement exists.
  const libraryQuery = useQuery({
    queryKey: ["web", "purchases", productId],
    queryFn: () => webApi.purchases.getLibrary(productId!),
    enabled: Boolean(user && productId),
    retry: false,
  });

  const library = libraryQuery.data ?? null;
  const unlockedAssetIds = new Set(
    library?.deliverableCategories.flatMap((g) =>
      g.assets.filter((a) => a.downloadAvailable).map((a) => a.id),
    ) ?? [],
  );

  const handleDownload = async (assetId: string) => {
    if (!productId) return;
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

  if (categories.length === 0) {
    return (
      <p className="text-sm text-[#737B75]">
        Deliverable breakdown will be published shortly.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {library && productId && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-950"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <span>
              <strong>Active Entitlement Verified:</strong> Authorized downloads
              are unlocked below and in your Purchase Library.
            </span>
          </div>
          <Link
            href={`/account/purchases/${productId}`}
            className="font-semibold text-[#153C32] underline"
          >
            Open Full Library →
          </Link>
        </div>
      )}

      {downloadError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          {downloadError}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {categories.map((group) => (
          <div
            key={group.category}
            className="rounded-xl border border-[#E7EAE5] bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E7EAE5] pb-3">
              <h3 className="text-sm font-semibold text-[#202622]">
                {ASSET_CATEGORY_LABELS[group.category]}
              </h3>
              <span className="rounded-md bg-[#F7F8F5] px-2 py-0.5 text-[11px] font-medium text-[#737B75]">
                {group.assets.length}{" "}
                {group.assets.length === 1 ? "file" : "files"}
              </span>
            </div>

            <ul className="mt-3.5 space-y-3">
              {group.assets.map((asset) => {
                const isAuthorizedDownload = unlockedAssetIds.has(asset.id);
                const canViewPublic = !asset.isLocked && Boolean(asset.previewUrl);

                return (
                  <li
                    key={asset.id}
                    className="rounded-xl border border-[#E7EAE5] bg-[#F7F8F5]/70 p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        {isAuthorizedDownload ? (
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#153C32]"
                            aria-hidden="true"
                          />
                        ) : asset.isLocked ? (
                          <Lock
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#B99A62]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Eye
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#153C32]"
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#202622]">
                            {asset.title}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#737B75]">
                            <FileText
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {asset.fileExtension.toUpperCase()} format ·{" "}
                              {formatFileSize(asset.fileSizeBytes)}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {canViewPublic && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewAsset({
                                title: asset.title,
                                url: asset.previewUrl!,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E7EAE5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#202622] transition hover:border-[#8FA99A]"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            View
                          </button>
                        )}

                        {isAuthorizedDownload ? (
                          <button
                            type="button"
                            disabled={downloadingId === asset.id}
                            onClick={() => void handleDownload(asset.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#153C32] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#102E26] disabled:opacity-60"
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            {downloadingId === asset.id
                              ? "Authorizing…"
                              : "Download"}
                          </button>
                        ) : (
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                              asset.isLocked
                                ? "border-amber-200 bg-amber-50 text-amber-800"
                                : "border-emerald-200 bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            {asset.isLocked
                              ? "Included after purchase"
                              : "Public Preview"}
                          </span>
                        )}
                      </div>
                    </div>

                    {asset.visibilityPolicy === "LOCKED_WITH_PREVIEW" &&
                      asset.lockedThumbnailUrl && (
                        <div className="mt-3 overflow-hidden rounded-lg border border-[#E7EAE5] bg-white">
                          <img
                            src={asset.lockedThumbnailUrl}
                            alt={`${asset.title} watermarked preview`}
                            loading="lazy"
                            className="h-36 w-full object-cover"
                          />
                        </div>
                      )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {/* Public Preview Modal */}
      {previewAsset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewAsset.title}
          onClick={() => setPreviewAsset(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#202622]/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#E7EAE5] pb-2">
              <p className="text-sm font-semibold text-[#202622]">
                {previewAsset.title} — Public Preview
              </p>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-[#737B75] hover:bg-[#F7F8F5] hover:text-[#202622]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <img
              src={previewAsset.url}
              alt={previewAsset.title}
              className="max-h-[75vh] w-full rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
