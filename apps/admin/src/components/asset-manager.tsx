"use client";

import type {
  AssetCategoryType,
  AssetVisibilityPolicyType,
} from "@designkardo/shared-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  RefreshCw,
  Star,
  Trash2,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { useCallback, useState } from "react";
import {
  adminApi,
  type AdminProductAsset,
  ApiError,
  computeFileSha256,
  uploadToPresignedUrl,
} from "@/lib/api-client";
import {
  ALL_ASSET_CATEGORIES,
  ASSET_CATEGORY_LABELS,
  formatFileSize,
} from "@/lib/format";

interface UploadQueueItem {
  localId: string;
  file: File;
  category: AssetCategoryType;
  visibilityPolicy: AssetVisibilityPolicyType;
  progress: number;
  status: "uploading" | "completing" | "done" | "error";
  error?: string;
}

export function AssetManager({ productId }: { productId: string }) {
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] =
    useState<AssetCategoryType>("EXTERIOR_3D");
  const [selectedPolicy, setSelectedPolicy] =
    useState<AssetVisibilityPolicyType>("PUBLIC_PREVIEW");
  const [isDragging, setIsDragging] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [actionError, setActionError] = useState<string | null>(null);

  const assetsQuery = useQuery({
    queryKey: ["admin", "products", productId, "assets"],
    queryFn: () => adminApi.assets.list(productId),
  });

  const refreshAssets = useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: ["admin", "products", productId, "assets"],
    });
    void queryClient.invalidateQueries({
      queryKey: ["admin", "products", productId],
    });
  }, [queryClient, productId]);

  const updateQueueItem = (
    localId: string,
    patch: Partial<UploadQueueItem>,
  ) => {
    setUploadQueue((prev) =>
      prev.map((item) => (item.localId === localId ? { ...item, ...patch } : item)),
    );
  };

  const processUpload = useCallback(
    async (item: UploadQueueItem) => {
      updateQueueItem(item.localId, { status: "uploading", progress: 0, error: undefined });
      try {
        const ext = item.file.name.split(".").pop()?.toLowerCase() ?? "";
        const checksum = await computeFileSha256(item.file);

        const init = await adminApi.assets.initiateUpload(productId, {
          category: item.category,
          title: item.file.name.replace(/\.[^.]+$/, ""),
          visibilityPolicy: item.visibilityPolicy,
          originalFileName: item.file.name,
          mimeType: item.file.type || "application/octet-stream",
          fileExtension: ext,
          fileSizeBytes: item.file.size,
        });

        await uploadToPresignedUrl(init.uploadUrl, item.file, (pct) => {
          updateQueueItem(item.localId, { progress: pct });
        });

        updateQueueItem(item.localId, { status: "completing", progress: 100 });
        await adminApi.assets.completeUpload(productId, init.assetId, checksum);
        updateQueueItem(item.localId, { status: "done" });
        refreshAssets();
      } catch (err) {
        updateQueueItem(item.localId, {
          status: "error",
          error: err instanceof Error ? err.message : "Upload failed",
        });
      }
    },
    [productId, refreshAssets],
  );

  const enqueueFiles = (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;

    const newItems: UploadQueueItem[] = list.map((file) => ({
      localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      category: selectedCategory,
      visibilityPolicy: selectedPolicy,
      progress: 0,
      status: "uploading",
    }));

    setUploadQueue((prev) => [...newItems, ...prev]);
    newItems.forEach((item) => void processUpload(item));
  };

  const assetMutation = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => {
      setActionError(null);
      refreshAssets();
    },
    onError: (err) => {
      setActionError(err instanceof ApiError ? err.message : "Asset action failed");
    },
  });

  const assets = assetsQuery.data ?? [];

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= assets.length) return;
    const reordered = [...assets];
    const [moved] = reordered.splice(index, 1);
    if (!moved) return;
    reordered.splice(target, 0, moved);
    const items = reordered.map((a, idx) => ({ assetId: a.id, displayOrder: idx }));
    assetMutation.mutate(() => adminApi.assets.reorder(productId, items));
  };

  return (
    <div className="space-y-6">
      {/* Upload Dropzone */}
      <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="upload-cat" className="block text-xs font-medium text-stone-700">
              Target Category
            </label>
            <select
              id="upload-cat"
              value={selectedCategory}
              onChange={(e) => {
                const nextCategory = e.target.value as AssetCategoryType;
                setSelectedCategory(nextCategory);
                setSelectedPolicy(
                  nextCategory === "EXTERIOR_3D"
                    ? "PUBLIC_PREVIEW"
                    : "PURCHASE_ONLY",
                );
              }}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            >
              {ALL_ASSET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {ASSET_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1">
            <label htmlFor="upload-vis" className="block text-xs font-medium text-stone-700">
              Visibility Policy
            </label>
            <select
              id="upload-vis"
              value={selectedPolicy}
              onChange={(e) =>
                setSelectedPolicy(e.target.value as AssetVisibilityPolicyType)
              }
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            >
              <option value="PURCHASE_ONLY">PURCHASE_ONLY (Locked Deliverable)</option>
              <option value="LOCKED_WITH_PREVIEW">LOCKED_WITH_PREVIEW (Watermarked Thumb)</option>
              <option value="PUBLIC_PREVIEW">PUBLIC_PREVIEW (Requires Approval)</option>
            </select>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            enqueueFiles(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
            isDragging
              ? "border-stone-900 bg-stone-100"
              : "border-stone-300 bg-stone-50/60"
          }`}
        >
          <UploadCloud className="mb-2 h-8 w-8 text-stone-400" aria-hidden="true" />
          <p className="text-sm font-medium text-stone-800">
            Drag &amp; drop architectural files here, or browse
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Uploads directly to private storage via presigned URL with SHA-256 verification.
          </p>
          <label className="mt-4 cursor-pointer rounded-lg bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800">
            Select Files
            <input
              type="file"
              multiple
              className="sr-only"
              onChange={(e) => {
                if (e.target.files) enqueueFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        {uploadQueue.length > 0 && (
          <ul className="space-y-2">
            {uploadQueue.map((item) => (
              <li
                key={item.localId}
                className="flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1 pr-4">
                  <div className="flex justify-between">
                    <span className="truncate font-medium text-stone-800">
                      {item.file.name}
                    </span>
                    <span className="text-stone-500">
                      {item.status === "done"
                        ? "Queued for verification"
                        : item.status === "error"
                          ? item.error
                          : `${item.progress}%`}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                    <div
                      className={`h-full transition-all ${
                        item.status === "error" ? "bg-red-500" : "bg-stone-900"
                      }`}
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </div>
                {item.status === "error" && (
                  <button
                    type="button"
                    onClick={() => void processUpload(item)}
                    className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2 py-1 text-xs font-medium hover:bg-stone-100"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    Retry
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Asset List */}
      <section className="rounded-xl border border-stone-200 bg-white p-6">
        {actionError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {actionError}
          </div>
        )}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-stone-900">
            Product Assets ({assets.length})
          </h2>
          <button
            type="button"
            onClick={refreshAssets}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh Status
          </button>
        </div>

        {assetsQuery.isLoading ? (
          <p className="py-6 text-center text-sm text-stone-500">Loading assets…</p>
        ) : assets.length === 0 ? (
          <p className="py-8 text-center text-sm text-stone-500">
            No assets uploaded yet. Upload your main 3D exterior elevation and deliverables above.
          </p>
        ) : (
          <div className="space-y-3">
            {assets.map((asset, idx) => (
              <AssetRow
                key={asset.id}
                asset={asset}
                isFirst={idx === 0}
                isLast={idx === assets.length - 1}
                onMoveUp={() => handleMove(idx, -1)}
                onMoveDown={() => handleMove(idx, 1)}
                onChangePolicy={(policy) =>
                  assetMutation.mutate(() =>
                    adminApi.assets.update(productId, asset.id, {
                      visibilityPolicy: policy,
                    }),
                  )
                }
                onApprovePublic={() =>
                  assetMutation.mutate(() =>
                    adminApi.assets.approvePublic(productId, asset.id),
                  )
                }
                onReject={() => {
                  const reason = window.prompt("Rejection reason:", "Does not meet quality standards");
                  if (reason && reason.trim().length >= 3) {
                    assetMutation.mutate(() =>
                      adminApi.assets.reject(productId, asset.id, reason.trim()),
                    );
                  }
                }}
                onSetPrimary={() =>
                  assetMutation.mutate(() =>
                    adminApi.assets.setPrimaryElevation(productId, asset.id),
                  )
                }
                onDelete={() => {
                  if (
                    window.confirm(
                      `Delete "${asset.title}"? This removes the file from storage.`,
                    )
                  ) {
                    assetMutation.mutate(() =>
                      adminApi.assets.delete(productId, asset.id),
                    );
                  }
                }}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function AssetRow({
  asset,
  isFirst,
  isLast,
  onMoveUp,
  onMoveDown,
  onChangePolicy,
  onApprovePublic,
  onReject,
  onSetPrimary,
  onDelete,
}: {
  asset: AdminProductAsset;
  isFirst: boolean;
  isLast: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onChangePolicy: (policy: AssetVisibilityPolicyType) => void;
  onApprovePublic: () => void;
  onReject: () => void;
  onSetPrimary: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-stone-200 p-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-stone-900">{asset.title}</span>
          {asset.isPrimaryElevation && (
            <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-2 py-0.5 text-[11px] font-medium text-white">
              <Star className="h-3 w-3" aria-hidden="true" />
              Primary Elevation
            </span>
          )}
          <span className="rounded bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700">
            {ASSET_CATEGORY_LABELS[asset.category]}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              asset.uploadStatus === "READY"
                ? "bg-emerald-50 text-emerald-700"
                : asset.uploadStatus === "REJECTED"
                  ? "bg-red-50 text-red-700"
                  : "bg-amber-50 text-amber-700"
            }`}
          >
            {asset.uploadStatus}
          </span>
          {asset.isApprovedForPublic && (
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
              Public Approved
            </span>
          )}
        </div>
        <p className="text-xs text-stone-500">
          {asset.originalFileName} · {asset.fileExtension.toUpperCase()} ·{" "}
          {formatFileSize(asset.fileSizeBytes)}
          {asset.rejectionReason ? ` · Rejected: ${asset.rejectionReason}` : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={`Visibility policy for ${asset.title}`}
          value={asset.visibilityPolicy}
          onChange={(e) =>
            onChangePolicy(e.target.value as AssetVisibilityPolicyType)
          }
          className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
        >
          <option value="PURCHASE_ONLY">PURCHASE_ONLY</option>
          <option value="LOCKED_WITH_PREVIEW">LOCKED_WITH_PREVIEW</option>
          <option value="PUBLIC_PREVIEW">PUBLIC_PREVIEW</option>
        </select>

        {asset.visibilityPolicy === "PUBLIC_PREVIEW" &&
          asset.uploadStatus === "READY" &&
          !asset.isApprovedForPublic && (
            <button
              type="button"
              onClick={onApprovePublic}
              className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-800"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Approve Public
            </button>
          )}

        {asset.category === "EXTERIOR_3D" &&
          asset.uploadStatus === "READY" &&
          !asset.isPrimaryElevation && (
            <button
              type="button"
              onClick={onSetPrimary}
              className="inline-flex items-center gap-1 rounded border border-stone-300 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
            >
              <Star className="h-3.5 w-3.5" aria-hidden="true" />
              Set Primary
            </button>
          )}

        <button
          type="button"
          onClick={onReject}
          title="Reject asset"
          className="inline-flex items-center gap-1 rounded border border-stone-200 px-2 py-1 text-xs text-stone-600 hover:bg-stone-100"
        >
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Reject
        </button>

        <button
          type="button"
          disabled={isFirst}
          onClick={onMoveUp}
          aria-label="Move asset up"
          className="rounded border border-stone-200 p-1 text-stone-500 hover:bg-stone-100 disabled:opacity-40"
        >
          <ArrowUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          disabled={isLast}
          onClick={onMoveDown}
          aria-label="Move asset down"
          className="rounded border border-stone-200 p-1 text-stone-500 hover:bg-stone-100 disabled:opacity-40"
        >
          <ArrowDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${asset.title}`}
          className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
