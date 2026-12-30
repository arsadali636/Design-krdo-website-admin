import type { Metadata } from "next";
import Link from "next/link";
import { ConstructionCostEstimator } from "@/components/construction-cost-estimator";

export const metadata: Metadata = {
  title: "House Construction Cost Estimator (India)",
  description:
    "Calculate an indicative residential construction budget for your Indian plot by city, floors, built-up area, and finishing package.",
  alternates: { canonical: "/cost-estimator" },
};

export default function CostEstimatorPage() {
  return (
    <main>
      <section className="border-b border-[#E7EAE5] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#B99A62]">
            Residential Budget Planning · India
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#202622] sm:text-4xl">
            House Construction Cost Estimator
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#737B75]">
            Estimate indicative construction area, per-square-foot rate, and
            category-wise budget before commissioning your architectural
            drawings. Pair your budget with a ready-made{" "}
            <Link
              href="/house-plans"
              className="font-semibold text-[#153C32] underline"
            >
              DesignKardo house plan
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <ConstructionCostEstimator />
      </section>
    </main>
  );
}
