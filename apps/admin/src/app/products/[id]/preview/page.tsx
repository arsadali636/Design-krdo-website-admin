"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, Lock } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";
import { adminApi } from "@/lib/api-client";
import {
  ASSET_CATEGORY_LABELS,
  formatFileSize,
  formatInrFromPaise,
} from "@/lib/format";

export default function AdminProductPreviewPage() {
  const params = useParams<{ id: string }>();

  const previewQuery = useQuery({
    queryKey: ["admin", "products", params.id, "preview"],
    queryFn: () => adminApi.products.preview(params.id),
  });

  const product = previewQuery.data;

  return (
    <AdminShell
      title="Customer Page Preview"
      breadcrumbs={[
        { label: "Products", href: "/products" },
        { label: product?.title ?? "Preview", href: `/products/${params.id}` },
        { label: "Preview" },
      ]}
      actions={
        <Link
          href={`/products/${params.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Editor
        </Link>
      }
    >
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
        Sanitized Customer Preview — Rendered from{" "}
        <code>GET /api/v1/admin/products/:id/preview</code>. Private original files and storage keys are never exposed here.
      </div>

      {previewQuery.isLoading ? (
        <div className="rounded-xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
          Loading sanitized preview…
        </div>
      ) : previewQuery.isError || !product ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-10 text-center text-sm text-red-700">
          Unable to load preview.
        </div>
      ) : (
        <div className="space-y-8 rounded-xl border border-stone-200 bg-white p-6 sm:p-8">
          {/* Hero: Main 3D Elevation + Summary */}
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <div className="aspect-[16/10] overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                {product.primaryElevationUrl ? (
                  <img
                    src={product.primaryElevationUrl}
                    alt={`${product.title} 3D Exterior Elevation`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-stone-500">
                    No approved primary 3D elevation preview yet
                  </div>
                )}
              </div>

              {product.publicGallery.length > 0 && (
                <div className="grid grid-cols-4 gap-2">
                  {product.publicGallery.map((img) => (
                    <div
                      key={img.id}
                      className="aspect-[4/3] overflow-hidden rounded-lg border border-stone-200 bg-stone-100"
                    >
                      {img.previewUrl && (
                        <img
                          src={img.previewUrl}
                          alt={img.title}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-5 lg:col-span-5">
              <div>
                {product.category && (
                  <span className="text-xs font-medium uppercase tracking-wider text-stone-500">
                    {product.category.name}
                  </span>
                )}
                <h2 className="mt-1 text-2xl font-semibold text-stone-900">
                  {product.title}
                </h2>
                <p className="mt-2 text-sm text-stone-600">
                  {product.shortSummary}
                </p>
              </div>

              <div className="text-3xl font-semibold text-stone-900">
                {formatInrFromPaise(product.pricePaise)}
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-stone-200 bg-stone-50 p-4 text-xs">
                <SpecItem
                  label="Plot Size"
                  value={
                    product.plotWidthFt && product.plotLengthFt
                      ? `${product.plotWidthFt} × ${product.plotLengthFt} ft`
                      : "—"
                  }
                />
                <SpecItem
                  label="Built-Up Area"
                  value={
                    product.builtUpAreaSqFt
                      ? `${product.builtUpAreaSqFt} sq ft`
                      : "—"
                  }
                />
                <SpecItem label="Floors" value={product.floors ?? "—"} />
                <SpecItem label="Bedrooms" value={product.bedrooms ?? "—"} />
                <SpecItem label="Facing" value={product.facing ?? "—"} />
                <SpecItem
                  label="Vastu"
                  value={product.vastuCompliant ? "Compliant" : "Standard"}
                />
              </dl>

              <button
                type="button"
                disabled
                className="w-full rounded-lg bg-stone-900 px-4 py-3 text-sm font-medium text-white opacity-80"
              >
                Purchase Complete Design Package (Preview Mode)
              </button>
            </div>
          </div>

          {/* Deliverables */}
          <section className="space-y-4 border-t border-stone-200 pt-6">
            <h3 className="text-lg font-semibold text-stone-900">
              Included Architectural Deliverables
            </h3>
            {product.deliverableCategories.length === 0 ? (
              <p className="text-sm text-stone-500">
                No verified READY deliverables yet.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {product.deliverableCategories.map((group) => (
                  <div
                    key={group.category}
                    className="rounded-xl border border-stone-200 p-4"
                  >
                    <h4 className="mb-3 text-sm font-semibold text-stone-900">
                      {ASSET_CATEGORY_LABELS[group.category]}
                    </h4>
                    <ul className="space-y-2.5">
                      {group.assets.map((asset) => (
                        <li
                          key={asset.id}
                          className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {asset.isLocked ? (
                              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                            ) : (
                              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-medium text-stone-900">
                                {asset.title}
                              </p>
                              <p className="text-stone-500">
                                {asset.fileExtension.toUpperCase()} ·{" "}
                                {formatFileSize(asset.fileSizeBytes)}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded bg-white px-2 py-0.5 text-[11px] font-medium text-stone-600 border border-stone-200">
                            {asset.isLocked ? "Included after purchase" : "Public Preview"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* FAQs */}
          {product.faqs.length > 0 && (
            <section className="space-y-3 border-t border-stone-200 pt-6">
              <h3 className="text-lg font-semibold text-stone-900">FAQs</h3>
              <div className="space-y-2">
                {product.faqs.map((faq) => (
                  <details
                    key={faq.id}
                    className="rounded-lg border border-stone-200 px-4 py-3 text-sm"
                  >
                    <summary className="cursor-pointer font-medium text-stone-900">
                      {faq.question}
                    </summary>
                    <p className="mt-2 text-stone-600">{faq.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </AdminShell>
  );
}

function SpecItem({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="text-stone-500">{label}</dt>
      <dd className="font-medium text-stone-900">{value}</dd>
    </div>
  );
}
