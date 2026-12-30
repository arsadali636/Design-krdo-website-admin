"use client";

import type { PublicAssetPreviewDto } from "@designkardo/shared-types";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Box,
  CheckCircle2,
  Download,
  FileCode2,
  Lock,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { webApi, WebApiError } from "@/lib/api-client";
import { useWebAuth } from "@/lib/auth-context";
import { formatFileSize, formatInrFromPaise } from "@/lib/format";

export interface ModelProductGroup {
  productId: string;
  productSlug: string;
  productTitle: string;
  pricePaise: number;
  primaryElevationUrl: string | null;
  assets: PublicAssetPreviewDto[];
}

function ModelProductCard({ group }: { group: ModelProductGroup }) {
  const { user } = useWebAuth();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const libraryQuery = useQuery({
    queryKey: ["web", "purchases", group.productId],
    queryFn: () => webApi.purchases.getLibrary(group.productId),
    enabled: Boolean(user),
    retry: false,
  });

  const unlockedIds = new Set(
    libraryQuery.data?.deliverableCategories.flatMap((cat) =>
      cat.assets.filter((a) => a.downloadAvailable).map((a) => a.id),
    ) ?? [],
  );

  const handleDownload = async (assetId: string) => {
    setDownloadError(null);
    setDownloadingId(assetId);
    try {
      const signed = await webApi.purchases.requestDownload(
        group.productId,
        assetId,
      );
      window.open(signed.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setDownloadError(
        err instanceof WebApiError
          ? err.message
          : "Unable to authorize model download.",
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[#E7EAE5] bg-white shadow-sm">
      <div className="grid gap-5 p-5 sm:grid-cols-12">
        <Link
          href={`/house-plans/${group.productSlug}`}
          className="aspect-[4/3] overflow-hidden rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] sm:col-span-4"
        >
          {group.primaryElevationUrl ? (
            <img
              src={group.primaryElevationUrl}
              alt={group.productTitle}
              loading="lazy"
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-[#737B75]">
              <Box className="h-6 w-6 text-[#8FA99A]" aria-hidden="true" />
            </div>
          )}
        </Link>

        <div className="flex flex-col justify-between sm:col-span-8">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#202622]">
                <Link
                  href={`/house-plans/${group.productSlug}`}
                  className="hover:text-[#153C32]"
                >
                  {group.productTitle}
                </Link>
              </h2>
              <span className="text-sm font-semibold text-[#153C32]">
                {formatInrFromPaise(group.pricePaise)}
              </span>
            </div>

            {downloadError && (
              <div
                role="alert"
                className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {downloadError}
              </div>
            )}

            <ul className="mt-3 space-y-2">
              {group.assets.map((asset) => {
                const canDownload = unlockedIds.has(asset.id);
                return (
                  <li
                    key={asset.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {canDownload ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-[#153C32]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Lock
                          className="h-4 w-4 shrink-0 text-[#B99A62]"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#202622]">
                          {asset.title}
                        </p>
                        <p className="text-[11px] text-[#737B75]">
                          {asset.fileExtension.toUpperCase()} ·{" "}
                          {formatFileSize(asset.fileSizeBytes)}
                        </p>
                      </div>
                    </div>

                    {canDownload ? (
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
                      <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                        Included after purchase
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-4 flex justify-end">
            <Link
              href={`/house-plans/${group.productSlug}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#153C32] hover:underline"
            >
              View Package &amp; Purchase
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ModelsShowcaseClient({
  groups,
  apiError = false,
}: {
  groups: ModelProductGroup[];
  apiError?: boolean;
}) {
  if (apiError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
        Unable to load 3D &amp; CAD model catalog right now. Please try again
        shortly.
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E7EAE5] bg-white p-8 shadow-sm sm:p-12">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF1EE] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#153C32]">
            <FileCode2 className="h-3.5 w-3.5 text-[#B99A62]" aria-hidden="true" />
            Coming Soon
          </span>
          <h2 className="mt-4 text-2xl font-semibold tracking-tight text-[#202622]">
            Standalone 3D Model Library Coming Soon
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#737B75]">
            No standalone 3D model files are published yet. You can explore
            ready-made residential packages with 3D exterior elevations and
            technical drawings, or contact our studio for custom 3D modeling.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/house-plans"
              className="inline-flex items-center gap-2 rounded-xl bg-[#153C32] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#102E26]"
            >
              Browse House Plans
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/custom-design"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] px-5 py-3 text-sm font-semibold text-[#202622] transition hover:border-[#8FA99A]"
            >
              Custom Design Inquiry
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <ModelProductCard key={group.productId} group={group} />
      ))}
    </div>
  );
}
