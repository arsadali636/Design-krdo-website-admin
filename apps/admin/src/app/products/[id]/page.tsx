"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Eye, Globe } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import { AssetManager } from "@/components/asset-manager";
import {
  ProductEditorForm,
  type ProductFormValues,
  toProductApiPayload,
} from "@/components/product-editor-form";
import { adminApi, ApiError } from "@/lib/api-client";

export default function EditProductPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"details" | "assets">(
    searchParams.get("tab") === "assets" ? "assets" : "details",
  );
  const [serverError, setServerError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const productQuery = useQuery({
    queryKey: ["admin", "products", params.id],
    queryFn: () => adminApi.products.get(params.id),
  });

  const lifecycleMutation = useMutation({
    mutationFn: async (action: "publish" | "unpublish" | "archive") => {
      if (action === "publish") return adminApi.products.publish(params.id);
      if (action === "unpublish") return adminApi.products.unpublish(params.id);
      return adminApi.products.archive(params.id);
    },
    onSuccess: (updated) => {
      setServerError(null);
      setSuccessNotice(`Product status updated to ${updated.status}`);
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    },
    onError: (err) => {
      setSuccessNotice(null);
      setServerError(err instanceof ApiError ? err.message : "Lifecycle action failed");
    },
  });

  const handleUpdate = async (values: ProductFormValues) => {
    setServerError(null);
    setSuccessNotice(null);
    try {
      await adminApi.products.update(params.id, toProductApiPayload(values));
      setSuccessNotice("Product details saved.");
      void queryClient.invalidateQueries({ queryKey: ["admin", "products"] });
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : "Failed to save changes");
    }
  };

  const product = productQuery.data;

  return (
    <AdminShell
      title={product?.title ?? "Edit Product"}
      breadcrumbs={[
        { label: "Products", href: "/products" },
        { label: product?.title ?? "Edit" },
      ]}
      actions={
        product && (
          <>
            <Link
              href={`/products/${product.id}/preview`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              Preview Product
            </Link>
            {product.status === "DRAFT" ? (
              <button
                type="button"
                onClick={() => lifecycleMutation.mutate("publish")}
                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-2 text-xs font-medium text-white hover:bg-stone-800"
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                Publish
              </button>
            ) : product.status === "PUBLISHED" ? (
              <button
                type="button"
                onClick={() => lifecycleMutation.mutate("unpublish")}
                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 hover:bg-amber-100"
              >
                Unpublish
              </button>
            ) : null}
            {product.status !== "ARCHIVED" && (
              <button
                type="button"
                onClick={() => lifecycleMutation.mutate("archive")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                Archive
              </button>
            )}
          </>
        )
      }
    >
      {successNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {successNotice}
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
        >
          <span>{serverError}</span>
          {serverError.toLowerCase().includes("elevation") && (
            <button
              type="button"
              onClick={() => setActiveTab("assets")}
              className="rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-800 hover:bg-red-100"
            >
              Go to Assets &amp; Deliverables →
            </button>
          )}
        </div>
      )}

      <div className="flex gap-2 border-b border-stone-200">
        <button
          type="button"
          onClick={() => setActiveTab("details")}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === "details"
              ? "border-stone-900 text-stone-900"
              : "border-transparent text-stone-500 hover:text-stone-900"
          }`}
        >
          Product Details &amp; Specs
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("assets")}
          className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            activeTab === "assets"
              ? "border-stone-900 text-stone-900"
              : "border-transparent text-stone-500 hover:text-stone-900"
          }`}
        >
          Assets &amp; Deliverables
        </button>
      </div>

      {productQuery.isLoading ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          Loading product…
        </div>
      ) : productQuery.isError || !product ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-700">
          Product not found or failed to load.
        </div>
      ) : activeTab === "details" ? (
        <ProductEditorForm
          initialProduct={product}
          onSubmitValues={handleUpdate}
          submitLabel="Save Changes"
          serverError={null}
        />
      ) : (
        <AssetManager productId={product.id} />
      )}
    </AdminShell>
  );
}
