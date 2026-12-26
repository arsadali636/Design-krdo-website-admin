"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { adminApi, type AdminProductRecord } from "@/lib/api-client";
import { slugifyTitle } from "@/lib/format";

export const productFormSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
  slug: z
    .string()
    .trim()
    .min(3, "Slug must be at least 3 characters")
    .max(160)
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers, and hyphens only"),
  categoryId: z.string().optional().default(""),
  shortSummary: z
    .string()
    .trim()
    .min(10, "Short summary must be at least 10 characters")
    .max(400),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(20000),
  priceInr: z.coerce
    .number()
    .min(1, "Price must be at least ₹1"),
  plotWidthFt: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().positive().optional(),
  ),
  plotLengthFt: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().positive().optional(),
  ),
  plotAreaSqFt: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().int().positive().optional(),
  ),
  builtUpAreaSqFt: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().int().positive().optional(),
  ),
  floors: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().int().min(1).max(50).optional(),
  ),
  bedrooms: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().int().min(0).max(50).optional(),
  ),
  bathrooms: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().int().min(0).max(50).optional(),
  ),
  facing: z.string().max(40).optional().default(""),
  architecturalStyle: z.string().max(80).optional().default(""),
  vastuCompliant: z.boolean().default(false),
  inventoryCount: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().int().min(0).optional(),
  ),
  faqs: z
    .array(
      z.object({
        question: z.string().trim().min(5, "Question must be at least 5 characters").max(300),
        answer: z.string().trim().min(5, "Answer must be at least 5 characters").max(5000),
      }),
    )
    .default([]),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

export function toProductApiPayload(values: ProductFormValues) {
  return {
    title: values.title,
    slug: values.slug,
    categoryId: values.categoryId || undefined,
    shortSummary: values.shortSummary,
    description: values.description,
    pricePaise: Math.round(values.priceInr * 100),
    plotWidthFt: values.plotWidthFt,
    plotLengthFt: values.plotLengthFt,
    plotAreaSqFt: values.plotAreaSqFt,
    builtUpAreaSqFt: values.builtUpAreaSqFt,
    floors: values.floors,
    bedrooms: values.bedrooms,
    bathrooms: values.bathrooms,
    facing: values.facing || undefined,
    architecturalStyle: values.architecturalStyle || undefined,
    vastuCompliant: values.vastuCompliant,
    inventoryCount: values.inventoryCount ?? null,
    faqs: values.faqs.map((f, idx) => ({
      question: f.question,
      answer: f.answer,
      displayOrder: idx,
    })),
  };
}

export function ProductEditorForm({
  initialProduct,
  onSubmitValues,
  submitLabel,
  serverError,
}: {
  initialProduct?: AdminProductRecord;
  onSubmitValues: (values: ProductFormValues) => Promise<void>;
  submitLabel: string;
  serverError?: string | null;
}) {
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => adminApi.categories.list(),
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    mode: "onBlur",
    defaultValues: initialProduct
      ? {
          title: initialProduct.title,
          slug: initialProduct.slug,
          categoryId: initialProduct.categoryId ?? "",
          shortSummary: initialProduct.shortSummary,
          description: initialProduct.description,
          priceInr: initialProduct.pricePaise / 100,
          plotWidthFt: initialProduct.plotWidthFt
            ? Number(initialProduct.plotWidthFt)
            : undefined,
          plotLengthFt: initialProduct.plotLengthFt
            ? Number(initialProduct.plotLengthFt)
            : undefined,
          plotAreaSqFt: initialProduct.plotAreaSqFt ?? undefined,
          builtUpAreaSqFt: initialProduct.builtUpAreaSqFt ?? undefined,
          floors: initialProduct.floors ?? undefined,
          bedrooms: initialProduct.bedrooms ?? undefined,
          bathrooms: initialProduct.bathrooms ?? undefined,
          facing: initialProduct.facing ?? "",
          architecturalStyle: initialProduct.architecturalStyle ?? "",
          vastuCompliant: initialProduct.vastuCompliant,
          inventoryCount: initialProduct.inventoryCount ?? undefined,
          faqs: (initialProduct.faqs ?? []).map((f) => ({
            question: f.question,
            answer: f.answer,
          })),
        }
      : {
          vastuCompliant: false,
          faqs: [],
        },
  });

  const { fields, append, remove, swap } = useFieldArray({
    control,
    name: "faqs",
  });

  return (
    <form onSubmit={handleSubmit(onSubmitValues)} noValidate className="space-y-6">
      {serverError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {serverError}
        </div>
      )}

      {/* Basic Info */}
      <fieldset className="space-y-4 rounded-xl border border-stone-200 bg-white p-6">
        <legend className="px-1 text-base font-semibold text-stone-900">
          Basic Information
        </legend>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prod-title" className="block text-sm font-medium text-stone-700">
              Product Title *
            </label>
            <input
              id="prod-title"
              type="text"
              {...register("title")}
              onBlur={() => {
                if (!initialProduct && !getValues("slug")) {
                  setValue("slug", slugifyTitle(getValues("title")));
                }
              }}
              aria-invalid={Boolean(errors.title)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              placeholder="30x40 Modern Duplex Villa"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="prod-slug" className="block text-sm font-medium text-stone-700">
              URL Slug *
            </label>
            <input
              id="prod-slug"
              type="text"
              {...register("slug")}
              aria-invalid={Boolean(errors.slug)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              placeholder="30x40-modern-duplex-villa"
            />
            {errors.slug && (
              <p className="mt-1 text-xs text-red-600">{errors.slug.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="prod-cat" className="block text-sm font-medium text-stone-700">
              Category
            </label>
            <select
              id="prod-cat"
              {...register("categoryId")}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">Select category…</option>
              {(categoriesQuery.data ?? []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="prod-price" className="block text-sm font-medium text-stone-700">
              Price (INR ₹) *
            </label>
            <input
              id="prod-price"
              type="number"
              step="0.01"
              {...register("priceInr")}
              aria-invalid={Boolean(errors.priceInr)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              placeholder="4999"
            />
            {errors.priceInr && (
              <p className="mt-1 text-xs text-red-600">{errors.priceInr.message}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="prod-summary" className="block text-sm font-medium text-stone-700">
            Short Summary *
          </label>
          <input
            id="prod-summary"
            type="text"
            {...register("shortSummary")}
            aria-invalid={Boolean(errors.shortSummary)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          {errors.shortSummary && (
            <p className="mt-1 text-xs text-red-600">{errors.shortSummary.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="prod-desc" className="block text-sm font-medium text-stone-700">
            Full Description *
          </label>
          <textarea
            id="prod-desc"
            rows={4}
            {...register("description")}
            aria-invalid={Boolean(errors.description)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          {errors.description && (
            <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>
          )}
        </div>
      </fieldset>

      {/* Architectural Specifications */}
      <fieldset className="space-y-4 rounded-xl border border-stone-200 bg-white p-6">
        <legend className="px-1 text-base font-semibold text-stone-900">
          Architectural Specifications
        </legend>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <NumberField id="plot-w" label="Plot Width (ft)" {...register("plotWidthFt")} />
          <NumberField id="plot-l" label="Plot Length (ft)" {...register("plotLengthFt")} />
          <NumberField id="plot-a" label="Plot Area (sq ft)" {...register("plotAreaSqFt")} />
          <NumberField id="bua" label="Built-up Area (sq ft)" {...register("builtUpAreaSqFt")} />
          <NumberField id="floors" label="Floors" {...register("floors")} />
          <NumberField id="bedrooms" label="Bedrooms" {...register("bedrooms")} />
          <NumberField id="bathrooms" label="Bathrooms" {...register("bathrooms")} />
          <NumberField id="inventory" label="Inventory Limit (optional)" {...register("inventoryCount")} />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="prod-facing" className="block text-sm font-medium text-stone-700">
              Facing
            </label>
            <input
              id="prod-facing"
              type="text"
              {...register("facing")}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              placeholder="East / North-East"
            />
          </div>

          <div>
            <label htmlFor="prod-style" className="block text-sm font-medium text-stone-700">
              Architectural Style
            </label>
            <input
              id="prod-style"
              type="text"
              {...register("architecturalStyle")}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              placeholder="Contemporary Indian"
            />
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-stone-700">
              <input
                type="checkbox"
                {...register("vastuCompliant")}
                className="h-4 w-4 rounded border-stone-300"
              />
              Vastu Compliant
            </label>
          </div>
        </div>
      </fieldset>

      {/* FAQs */}
      <fieldset className="space-y-4 rounded-xl border border-stone-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <legend className="px-1 text-base font-semibold text-stone-900">
            Product FAQs
          </legend>
          <button
            type="button"
            onClick={() => append({ question: "", answer: "" })}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add FAQ
          </button>
        </div>

        {fields.length === 0 ? (
          <p className="text-sm text-stone-500">
            No FAQs added yet. Add common buyer questions about CAD customization, setback rules, or deliverables.
          </p>
        ) : (
          <div className="space-y-3">
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="space-y-2 rounded-lg border border-stone-200 bg-stone-50/50 p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-stone-500">
                    FAQ #{index + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => swap(index, index - 1)}
                      aria-label="Move FAQ up"
                      className="rounded p-1 text-stone-500 hover:bg-stone-200 disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === fields.length - 1}
                      onClick={() => swap(index, index + 1)}
                      aria-label="Move FAQ down"
                      className="rounded p-1 text-stone-500 hover:bg-stone-200 disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      aria-label="Remove FAQ"
                      className="rounded p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  {...register(`faqs.${index}.question`)}
                  placeholder="Question…"
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
                {errors.faqs?.[index]?.question && (
                  <p className="text-xs text-red-600">
                    {errors.faqs[index]?.question?.message}
                  </p>
                )}
                <textarea
                  rows={2}
                  {...register(`faqs.${index}.answer`)}
                  placeholder="Answer…"
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                />
                {errors.faqs?.[index]?.answer && (
                  <p className="text-xs text-red-600">
                    {errors.faqs[index]?.answer?.message}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </fieldset>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-stone-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-60"
        >
          {isSubmitting ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function NumberField({
  id,
  label,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-stone-700">
        {label}
      </label>
      <input
        id={id}
        type="number"
        step="any"
        {...rest}
        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
      />
    </div>
  );
}
