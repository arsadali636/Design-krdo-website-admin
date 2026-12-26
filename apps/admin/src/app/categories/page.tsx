"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AdminShell } from "@/components/admin-shell";
import { adminApi, ApiError } from "@/lib/api-client";
import { slugifyTitle } from "@/lib/format";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Name is required"),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers, and hyphens only"),
  description: z.string().optional(),
  displayOrder: z.coerce.number().int().min(0).default(0),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

export default function AdminCategoriesPage() {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => adminApi.categories.list(),
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { displayOrder: 0 },
  });

  const createMutation = useMutation({
    mutationFn: (values: CategoryFormValues) => adminApi.categories.create(values),
    onSuccess: () => {
      setServerError(null);
      reset();
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (err) => {
      setServerError(err instanceof ApiError ? err.message : "Failed to create category");
    },
  });

  return (
    <AdminShell
      title="Categories"
      breadcrumbs={[{ label: "Categories" }]}
    >
      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit((v) => createMutation.mutate(v))}
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-1"
        >
          <h2 className="text-base font-semibold text-stone-900">
            Create Category
          </h2>
          {serverError && (
            <div role="alert" className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700">
              {serverError}
            </div>
          )}

          <div>
            <label htmlFor="cat-name" className="block text-sm font-medium text-stone-700">
              Name *
            </label>
            <input
              id="cat-name"
              type="text"
              {...register("name")}
              onBlur={(e) => setValue("slug", slugifyTitle(e.target.value))}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="cat-slug" className="block text-sm font-medium text-stone-700">
              Slug *
            </label>
            <input
              id="cat-slug"
              type="text"
              {...register("slug")}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            {errors.slug && <p className="mt-1 text-xs text-red-600">{errors.slug.message}</p>}
          </div>

          <div>
            <label htmlFor="cat-desc" className="block text-sm font-medium text-stone-700">
              Description
            </label>
            <textarea
              id="cat-desc"
              rows={3}
              {...register("description")}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="cat-order" className="block text-sm font-medium text-stone-700">
              Display Order
            </label>
            <input
              id="cat-order"
              type="number"
              {...register("displayOrder")}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || createMutation.isPending}
            className="w-full rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-60"
          >
            Create Category
          </button>
        </form>

        <div className="dk-table-wrapper rounded-xl border border-stone-200 bg-white lg:col-span-2">
          {categoriesQuery.isLoading ? (
            <div className="p-8 text-center text-sm text-stone-500">Loading categories…</div>
          ) : (categoriesQuery.data ?? []).length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500">No categories yet.</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Slug</th>
                  <th className="px-4 py-3 font-medium">Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(categoriesQuery.data ?? []).map((cat) => (
                  <tr key={cat.id}>
                    <th scope="row" className="px-4 py-3 font-medium text-stone-900">
                      {cat.name}
                    </th>
                    <td className="px-4 py-3 text-stone-600">{cat.slug}</td>
                    <td className="px-4 py-3 text-stone-600">{cat.displayOrder}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
