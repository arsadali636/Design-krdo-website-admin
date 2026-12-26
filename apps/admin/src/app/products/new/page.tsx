"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminShell } from "@/components/admin-shell";
import {
  ProductEditorForm,
  type ProductFormValues,
  toProductApiPayload,
} from "@/components/product-editor-form";
import { adminApi, ApiError } from "@/lib/api-client";

export default function NewProductPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const handleCreate = async (values: ProductFormValues) => {
    setServerError(null);
    try {
      const created = await adminApi.products.create(toProductApiPayload(values));
      router.push(`/products/${created.id}?tab=assets`);
    } catch (err) {
      setServerError(
        err instanceof ApiError ? err.message : "Failed to create product",
      );
    }
  };

  return (
    <AdminShell
      title="New Architectural Product"
      breadcrumbs={[
        { label: "Products", href: "/products" },
        { label: "New Product" },
      ]}
    >
      <ProductEditorForm
        onSubmitValues={handleCreate}
        submitLabel="Create Draft & Continue to Assets"
        serverError={serverError}
      />
    </AdminShell>
  );
}
