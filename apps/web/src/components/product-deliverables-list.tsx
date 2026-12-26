import type { PublicDeliverableCategoryGroupDto } from "@designkardo/shared-types";
import { Eye, FileText, Lock } from "lucide-react";
import { ASSET_CATEGORY_LABELS, formatFileSize } from "@/lib/format";

export function ProductDeliverablesList({
  categories,
}: {
  categories: PublicDeliverableCategoryGroupDto[];
}) {
  if (categories.length === 0) {
    return (
      <p className="text-sm text-stone-500">
        Deliverable breakdown will be published shortly.
      </p>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {categories.map((group) => (
        <div
          key={group.category}
          className="rounded-lg border border-stone-200 bg-white p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-stone-900">
              {ASSET_CATEGORY_LABELS[group.category]}
            </h3>
            <span className="text-xs text-stone-500">
              {group.assets.length}{" "}
              {group.assets.length === 1 ? "file" : "files"}
            </span>
          </div>
          <ul className="mt-3 space-y-3">
            {group.assets.map((asset) => (
              <li
                key={asset.id}
                className="rounded-lg border border-stone-100 bg-stone-50/70 p-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    {asset.isLocked ? (
                      <Lock
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                        aria-hidden="true"
                      />
                    ) : (
                      <Eye
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900">
                        {asset.title}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500">
                        <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          {asset.fileExtension.toUpperCase()} format ·{" "}
                          {formatFileSize(asset.fileSizeBytes)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded border px-2 py-0.5 text-[11px] font-medium ${
                      asset.isLocked
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {asset.isLocked ? "Included after purchase" : "Public Preview"}
                  </span>
                </div>

                {asset.visibilityPolicy === "LOCKED_WITH_PREVIEW" &&
                  asset.lockedThumbnailUrl && (
                    <div className="mt-3 overflow-hidden rounded border border-stone-200 bg-white">
                      <img
                        src={asset.lockedThumbnailUrl}
                        alt={`${asset.title} watermarked preview`}
                        loading="lazy"
                        className="h-36 w-full object-cover"
                      />
                    </div>
                  )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
