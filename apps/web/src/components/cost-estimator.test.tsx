import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ConstructionCostEstimator } from "@/components/construction-cost-estimator";
import {
  calculateConstructionEstimate,
  COST_ESTIMATOR_CONFIG,
} from "@/config/cost-estimator-rates";

describe("Construction Cost Estimator (Phase D)", () => {
  it("calculates construction area, city-adjusted rate, and exact category breakdown", () => {
    const result = calculateConstructionEstimate({
      plotLengthFt: 40,
      plotWidthFt: 30,
      cityId: "pune", // multiplier 1.0
      floors: 2,
      bedrooms: 3,
      parkingCount: 1,
      balconyCount: 1,
      packageId: "classic", // 1840
    });

    expect(result.valid).toBe(true);
    if (!result.valid) return;

    // 1200 * 0.75 * 2 = 1800 + 130 + 40 = 1970 sq ft
    expect(result.plotAreaSqFt).toBe(1200);
    expect(result.baseBuiltUpSqFt).toBe(1800);
    expect(result.parkingAreaSqFt).toBe(130);
    expect(result.balconyAreaSqFt).toBe(40);
    expect(result.estimatedConstructionAreaSqFt).toBe(1970);
    expect(result.indicativeRatePerSqFt).toBe(1840);
    expect(result.estimatedTotalCostInr).toBe(1970 * 1840);

    const sumBreakdown = result.breakdown.reduce(
      (acc, item) => acc + item.amountInr,
      0,
    );
    expect(sumBreakdown).toBe(result.estimatedTotalCostInr);
    expect(result.breakdown).toHaveLength(
      COST_ESTIMATOR_CONFIG.categoryShares.length,
    );
  });

  it("applies city multiplier and package tier rates accurately", () => {
    const result = calculateConstructionEstimate({
      plotLengthFt: 50,
      plotWidthFt: 30,
      cityId: "mumbai", // multiplier 1.15
      floors: 1,
      bedrooms: 2,
      parkingCount: 0,
      balconyCount: 0,
      packageId: "royale", // 2270 * 1.15 = 2610.5 -> 2611
    });

    expect(result.valid).toBe(true);
    if (!result.valid) return;
    expect(result.indicativeRatePerSqFt).toBe(Math.round(2270 * 1.15));
    expect(result.estimatedConstructionAreaSqFt).toBe(
      Math.round(1500 * COST_ESTIMATOR_CONFIG.floorCoverageRatio),
    );
  });

  it("rejects invalid plot dimensions, floors, and unknown cities/packages", () => {
    expect(
      calculateConstructionEstimate({
        plotLengthFt: 0,
        plotWidthFt: 30,
        cityId: "pune",
        floors: 2,
        bedrooms: 3,
        parkingCount: 1,
        balconyCount: 1,
        packageId: "classic",
      }).valid,
    ).toBe(false);

    expect(
      calculateConstructionEstimate({
        plotLengthFt: 40,
        plotWidthFt: 30,
        cityId: "unknown-city",
        floors: 2,
        bedrooms: 3,
        parkingCount: 1,
        balconyCount: 1,
        packageId: "classic",
      }).valid,
    ).toBe(false);

    expect(
      calculateConstructionEstimate({
        plotLengthFt: 40,
        plotWidthFt: 30,
        cityId: "pune",
        floors: 9,
        bedrooms: 3,
        parkingCount: 1,
        balconyCount: 1,
        packageId: "classic",
      }).valid,
    ).toBe(false);
  });

  it("updates UI estimate interactively, handles invalid input, and carries summary to /contact", () => {
    render(<ConstructionCostEstimator showFullPageLink />);

    expect(screen.getByTestId("estimator-total-area")).toHaveTextContent(
      "1,970 sq ft",
    );

    // Switch package to Premium
    fireEvent.click(screen.getByRole("button", { name: /Premium/i }));
    const contactLink = screen.getByRole("link", {
      name: /Get Custom Construction Estimate/i,
    });
    expect(contactLink.getAttribute("href")).toContain("/contact?");
    expect(contactLink.getAttribute("href")).toContain("package=Premium");

    // Enter invalid plot length
    fireEvent.change(screen.getByLabelText(/Plot Length/i), {
      target: { value: "2" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      /Plot length and width must each be between 10 ft and 500 ft/i,
    );
  });
});
