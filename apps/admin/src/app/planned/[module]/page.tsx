"use client";

import { Clock } from "lucide-react";
import { useParams } from "next/navigation";
import { AdminShell } from "@/components/admin-shell";

const PLANNED_MODULE_LABELS: Record<string, string> = {
  "custom-projects": "Custom Architecture Projects",
  reviews: "Customer Reviews",
  coupons: "Coupons & Promotions",
  "cms-blog": "CMS & Editorial Blog",
  seo: "SEO Metadata Manager",
  "staff-permissions": "Staff & Permissions",
  "audit-logs": "System Audit Logs",
  settings: "Platform Settings",
};

export default function PlannedModulePage() {
  const params = useParams<{ module: string }>();
  const label = PLANNED_MODULE_LABELS[params.module] ?? "Planned Module";

  return (
    <AdminShell
      title={label}
      breadcrumbs={[{ label: "Planned" }, { label }]}
    >
      <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-stone-100 text-stone-600">
          <Clock className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-stone-900">
          {label} — Planned Feature
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-stone-500">
          This module is part of the DesignKardo roadmap and is not backed by an active API endpoint in Phase A. No simulated or placeholder data is displayed.
        </p>
      </div>
    </AdminShell>
  );
}
