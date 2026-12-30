"use client";

import {
  AlertCircle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Info,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  calculateConstructionEstimate,
  COST_ESTIMATOR_CONFIG,
  type ConstructionPackageId,
} from "@/config/cost-estimator-rates";

const INR_WHOLE = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function formatInrWhole(amount: number): string {
  return INR_WHOLE.format(amount);
}

export function ConstructionCostEstimator({
  showFullPageLink = false,
}: {
  showFullPageLink?: boolean;
}) {
  const [plotLengthFt, setPlotLengthFt] = useState<string>("40");
  const [plotWidthFt, setPlotWidthFt] = useState<string>("30");
  const [cityId, setCityId] = useState<string>("bengaluru");
  const [floors, setFloors] = useState<number>(2);
  const [bedrooms, setBedrooms] = useState<number>(3);
  const [parkingCount, setParkingCount] = useState<number>(1);
  const [balconyCount, setBalconyCount] = useState<number>(1);
  const [packageId, setPackageId] = useState<ConstructionPackageId>("classic");

  const estimate = useMemo(
    () =>
      calculateConstructionEstimate({
        plotLengthFt: Number(plotLengthFt),
        plotWidthFt: Number(plotWidthFt),
        cityId,
        floors,
        bedrooms,
        parkingCount,
        balconyCount,
        packageId,
      }),
    [
      plotLengthFt,
      plotWidthFt,
      cityId,
      floors,
      bedrooms,
      parkingCount,
      balconyCount,
      packageId,
    ],
  );

  const selectedPkg = COST_ESTIMATOR_CONFIG.packages.find(
    (p) => p.id === packageId,
  );

  const contactHref = useMemo(() => {
    if (!estimate.valid) return "/contact";
    const sp = new URLSearchParams({
      city: estimate.cityName,
      package: estimate.packageName,
      plot: `${plotLengthFt}x${plotWidthFt} ft (${estimate.plotAreaSqFt} sq ft)`,
      floors: floors === 1 ? "G" : `G+${floors - 1}`,
      bedrooms: String(bedrooms),
      area: String(estimate.estimatedConstructionAreaSqFt),
      rate: String(estimate.indicativeRatePerSqFt),
      total: String(estimate.estimatedTotalCostInr),
    });
    return `/contact?${sp.toString()}`;
  }, [estimate, plotLengthFt, plotWidthFt, floors, bedrooms]);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-12">
      {/* Left: Inputs Panel */}
      <div className="space-y-6 rounded-2xl border border-[#E7EAE5] bg-white p-6 shadow-sm lg:col-span-6">
        <div className="flex items-start justify-between gap-3 border-b border-[#E7EAE5] pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B99A62]">
              <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
              Interactive Budget Planner
            </span>
            <h2 className="mt-1 text-xl font-semibold text-[#202622]">
              Configure Your Site &amp; Package
            </h2>
          </div>
          {showFullPageLink && (
            <Link
              href="/cost-estimator"
              className="shrink-0 text-xs font-semibold text-[#153C32] underline-offset-4 hover:underline"
            >
              Full Estimator →
            </Link>
          )}
        </div>

        {/* Plot Length & Width */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="est-length"
              className="block text-xs font-medium text-[#202622]"
            >
              Plot Length (ft)
            </label>
            <input
              id="est-length"
              type="number"
              min={10}
              max={500}
              value={plotLengthFt}
              onChange={(e) => setPlotLengthFt(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-3 py-2 text-sm text-[#202622]"
            />
          </div>
          <div>
            <label
              htmlFor="est-width"
              className="block text-xs font-medium text-[#202622]"
            >
              Plot Width (ft)
            </label>
            <input
              id="est-width"
              type="number"
              min={10}
              max={500}
              value={plotWidthFt}
              onChange={(e) => setPlotWidthFt(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-3 py-2 text-sm text-[#202622]"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <span className="block text-xs font-medium text-[#737B75]">
              Plot Area
            </span>
            <div className="mt-1 flex h-[38px] items-center rounded-lg border border-[#E7EAE5] bg-[#EBF1EE] px-3 text-sm font-semibold text-[#153C32]">
              {estimate.valid
                ? `${estimate.plotAreaSqFt.toLocaleString("en-IN")} sq ft`
                : "—"}
            </div>
          </div>
        </div>

        {/* City & Floors */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="est-city"
              className="block text-xs font-medium text-[#202622]"
            >
              City / Location
            </label>
            <select
              id="est-city"
              value={cityId}
              onChange={(e) => setCityId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-3 py-2 text-sm text-[#202622]"
            >
              {COST_ESTIMATOR_CONFIG.cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="est-floors"
              className="block text-xs font-medium text-[#202622]"
            >
              Number of Floors
            </label>
            <select
              id="est-floors"
              value={floors}
              onChange={(e) => setFloors(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-3 py-2 text-sm text-[#202622]"
            >
              <option value={1}>Ground Only (G)</option>
              <option value={2}>Ground + 1 (G+1)</option>
              <option value={3}>Ground + 2 (G+2)</option>
              <option value={4}>Ground + 3 (G+3)</option>
            </select>
          </div>
        </div>

        {/* Bedrooms, Parking, Balconies */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="est-beds"
              className="block text-xs font-medium text-[#202622]"
            >
              Bedrooms
            </label>
            <select
              id="est-beds"
              value={bedrooms}
              onChange={(e) => setBedrooms(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-2.5 py-2 text-sm text-[#202622]"
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} BHK
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="est-parking"
              className="block text-xs font-medium text-[#202622]"
            >
              Parking
            </label>
            <select
              id="est-parking"
              value={parkingCount}
              onChange={(e) => setParkingCount(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-2.5 py-2 text-sm text-[#202622]"
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n} ({n * COST_ESTIMATOR_CONFIG.parkingSqFtPerUnit} sq ft)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="est-balcony"
              className="block text-xs font-medium text-[#202622]"
            >
              Balconies
            </label>
            <select
              id="est-balcony"
              value={balconyCount}
              onChange={(e) => setBalconyCount(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-[#E7EAE5] bg-[#F7F8F5] px-2.5 py-2 text-sm text-[#202622]"
            >
              {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} ({n * COST_ESTIMATOR_CONFIG.balconySqFtPerUnit} sq ft)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Package Tier Selection */}
        <div>
          <span className="block text-xs font-medium text-[#202622]">
            Construction Quality Package (Illustrative Base Rates)
          </span>
          <div className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {COST_ESTIMATOR_CONFIG.packages.map((pkg) => {
              const selected = pkg.id === packageId;
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setPackageId(pkg.id)}
                  aria-pressed={selected}
                  className={`rounded-xl border p-3 text-left transition ${
                    selected
                      ? "border-[#153C32] bg-[#153C32] text-white shadow-sm"
                      : "border-[#E7EAE5] bg-[#F7F8F5] text-[#202622] hover:border-[#8FA99A]"
                  }`}
                >
                  <p className="text-xs font-semibold">{pkg.name}</p>
                  <p
                    className={`mt-1 text-[11px] ${
                      selected ? "text-[#D7E2DC]" : "text-[#737B75]"
                    }`}
                  >
                    {formatInrWhole(pkg.illustrativeBaseRateInrPerSqFt)}/sq ft
                  </p>
                </button>
              );
            })}
          </div>
          {selectedPkg && (
            <ul className="mt-3 space-y-1 rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] p-3.5 text-xs text-[#737B75]">
              <li className="font-medium text-[#202622]">
                {selectedPkg.name} — {selectedPkg.tagline}
              </li>
              {selectedPkg.highlights.map((h) => (
                <li key={h} className="flex items-center gap-1.5">
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-[#153C32]"
                    aria-hidden="true"
                  />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Right: Responsive Results & Breakdown Panel */}
      <div className="space-y-5 rounded-2xl border border-[#E7EAE5] bg-white p-6 shadow-sm lg:col-span-6">
        {!estimate.valid ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{estimate.error}</span>
          </div>
        ) : (
          <>
            <div className="rounded-xl bg-[#153C32] p-6 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B99A62]">
                  Indicative Construction Estimate · {estimate.cityName}
                </span>
                <span className="rounded-md bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#D7E2DC]">
                  {estimate.packageName} Package
                </span>
              </div>

              <p
                data-testid="estimator-total-cost"
                className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl"
              >
                {formatInrWhole(estimate.estimatedTotalCostInr)}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-4 border-t border-white/15 pt-4 text-xs">
                <div>
                  <span className="text-[#8FA99A]">Est. Construction Area</span>
                  <p
                    data-testid="estimator-total-area"
                    className="mt-0.5 text-sm font-semibold text-white"
                  >
                    {estimate.estimatedConstructionAreaSqFt.toLocaleString(
                      "en-IN",
                    )}{" "}
                    sq ft
                  </p>
                </div>
                <div>
                  <span className="text-[#8FA99A]">Indicative Rate</span>
                  <p
                    data-testid="estimator-rate"
                    className="mt-0.5 text-sm font-semibold text-white"
                  >
                    {formatInrWhole(estimate.indicativeRatePerSqFt)} / sq ft
                  </p>
                </div>
              </div>
            </div>

            {/* Category Breakdown */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#202622]">
                Indicative Cost Breakdown
              </h3>
              <div className="space-y-2.5">
                {estimate.breakdown.map((item) => (
                  <div key={item.id} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[#202622]">
                        {item.label}{" "}
                        <span className="text-[#737B75]">
                          ({item.percentage}%)
                        </span>
                      </span>
                      <span className="font-semibold text-[#153C32]">
                        {formatInrWhole(item.amountInr)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#E7EAE5]">
                      <div
                        className="h-full rounded-full bg-[#153C32] transition-all duration-300"
                        style={{ width: `${item.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* CTA to Contact / Custom Inquiry Flow */}
            <Link
              href={contactHref}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#B99A62] px-5 py-3.5 text-sm font-semibold text-[#202622] transition hover:bg-[#c8aa74]"
            >
              Get Custom Construction Estimate
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            {/* Assumptions, Exclusions & Disclaimer */}
            <div className="space-y-2 rounded-xl border border-[#E7EAE5] bg-[#F7F8F5] p-4 text-[11px] leading-relaxed text-[#737B75]">
              <p className="flex items-center gap-1.5 font-semibold text-[#202622]">
                <Info className="h-3.5 w-3.5 text-[#153C32]" aria-hidden="true" />
                Assumptions, Exclusions &amp; Indicative Disclaimer
              </p>
              <p>
                <strong>Illustrative Model:</strong>{" "}
                {COST_ESTIMATOR_CONFIG.sourceNote} Baseline effective{" "}
                {COST_ESTIMATOR_CONFIG.effectiveDate}.
              </p>
              <p>
                <strong>Area Formula:</strong> Built-up area assumes{" "}
                {Math.round(COST_ESTIMATOR_CONFIG.floorCoverageRatio * 100)}%
                ground coverage per floor ({estimate.baseBuiltUpSqFt} sq ft) +{" "}
                {estimate.parkingAreaSqFt} sq ft parking +{" "}
                {estimate.balconyAreaSqFt} sq ft balconies.
              </p>
              <p>
                <strong>Exclusions:</strong> Land cost, municipal plan approval
                fees, borewell/sump, compound wall, soil testing, and loose
                furniture are excluded. Final costs depend on structural design,
                site soil conditions, and local contractor quotations.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
