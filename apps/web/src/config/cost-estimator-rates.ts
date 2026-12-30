export type ConstructionPackageId =
  | "standard"
  | "classic"
  | "premium"
  | "royale";

export interface ConstructionPackageConfig {
  id: ConstructionPackageId;
  name: string;
  tagline: string;
  illustrativeBaseRateInrPerSqFt: number;
  highlights: string[];
}

export interface CityRateConfig {
  id: string;
  name: string;
  multiplier: number;
}

export interface CostCategoryShare {
  id: string;
  label: string;
  percentage: number;
}

export interface CostEstimatorConfig {
  effectiveDate: string;
  sourceNote: string;
  floorCoverageRatio: number;
  parkingSqFtPerUnit: number;
  balconySqFtPerUnit: number;
  packages: ConstructionPackageConfig[];
  cities: CityRateConfig[];
  categoryShares: CostCategoryShare[];
}

/**
 * Configurable illustrative baseline rates for Indian residential construction.
 * These are sample planning baselines (not verified contractor quotes) and are
 * isolated here so future admin-managed pricing APIs can replace them directly.
 */
export const COST_ESTIMATOR_CONFIG: CostEstimatorConfig = {
  effectiveDate: "2026-12-01",
  sourceNote:
    "Illustrative configurable baseline rates for preliminary budgeting only (not a contractor quotation).",
  floorCoverageRatio: 0.75,
  parkingSqFtPerUnit: 130,
  balconySqFtPerUnit: 40,
  packages: [
    {
      id: "standard",
      name: "Standard",
      tagline: "Essential structural & functional residential finishes",
      illustrativeBaseRateInrPerSqFt: 1680,
      highlights: [
        "Standard ISI steel & OPC/PPC cement",
        "Vitrified tile flooring & basic sanitaryware",
        "Concealed copper wiring & standard emulsion paint",
      ],
    },
    {
      id: "classic",
      name: "Classic",
      tagline: "Balanced everyday durability and refined detailing",
      illustrativeBaseRateInrPerSqFt: 1840,
      highlights: [
        "Upgraded branded structural steel & waterproofing",
        "Granite kitchen counter & branded CP fittings",
        "Teak/engineered main door & UPVC windows",
      ],
    },
    {
      id: "premium",
      name: "Premium",
      tagline: "Elevated architectural finishes & modern fixtures",
      illustrativeBaseRateInrPerSqFt: 2110,
      highlights: [
        "Designer exterior cladding & weatherproof coatings",
        "Premium vitrified/wooden flooring & modular switches",
        "Concealed cisterns & acoustic UPVC/aluminium glazing",
      ],
    },
    {
      id: "royale",
      name: "Royale",
      tagline: "Bespoke luxury specifications & architectural detailing",
      illustrativeBaseRateInrPerSqFt: 2270,
      highlights: [
        "Italian marble / large-format slab allowances",
        "Smart-home automation readiness & designer lighting",
        "Custom facade louvers & premium architectural hardware",
      ],
    },
  ],
  cities: [
    { id: "bengaluru", name: "Bengaluru", multiplier: 1.05 },
    { id: "pune", name: "Pune", multiplier: 1.0 },
    { id: "hyderabad", name: "Hyderabad", multiplier: 0.98 },
    { id: "delhi-ncr", name: "Delhi NCR", multiplier: 1.04 },
    { id: "mumbai", name: "Mumbai MMR", multiplier: 1.15 },
    { id: "jaipur", name: "Jaipur", multiplier: 0.92 },
    { id: "other", name: "Other Indian Cities", multiplier: 0.94 },
  ],
  categoryShares: [
    { id: "structure", label: "Foundation & RCC Structure", percentage: 38 },
    { id: "masonry", label: "Masonry, Plaster & Waterproofing", percentage: 18 },
    { id: "finishes", label: "Flooring, Doors & Windows", percentage: 18 },
    { id: "mep", label: "Electrical, Plumbing & Sanitary", percentage: 14 },
    { id: "elevation", label: "Painting, Facade & Finishing", percentage: 12 },
  ],
};

export interface CostEstimateInput {
  plotLengthFt: number;
  plotWidthFt: number;
  cityId: string;
  floors: number;
  bedrooms: number;
  parkingCount: number;
  balconyCount: number;
  packageId: ConstructionPackageId;
}

export interface CostBreakdownItem {
  id: string;
  label: string;
  percentage: number;
  amountInr: number;
}

export type CostEstimateResult =
  | {
      valid: true;
      plotAreaSqFt: number;
      baseBuiltUpSqFt: number;
      parkingAreaSqFt: number;
      balconyAreaSqFt: number;
      estimatedConstructionAreaSqFt: number;
      indicativeRatePerSqFt: number;
      estimatedTotalCostInr: number;
      cityName: string;
      packageName: string;
      breakdown: CostBreakdownItem[];
    }
  | {
      valid: false;
      error: string;
    };

export function calculateConstructionEstimate(
  input: CostEstimateInput,
  config: CostEstimatorConfig = COST_ESTIMATOR_CONFIG,
): CostEstimateResult {
  if (
    !Number.isFinite(input.plotLengthFt) ||
    !Number.isFinite(input.plotWidthFt) ||
    input.plotLengthFt < 10 ||
    input.plotWidthFt < 10 ||
    input.plotLengthFt > 500 ||
    input.plotWidthFt > 500
  ) {
    return {
      valid: false,
      error: "Plot length and width must each be between 10 ft and 500 ft.",
    };
  }

  if (
    !Number.isInteger(input.floors) ||
    input.floors < 1 ||
    input.floors > 4
  ) {
    return {
      valid: false,
      error: "Number of floors must be between 1 (G) and 4 (G+3).",
    };
  }

  if (
    !Number.isInteger(input.bedrooms) ||
    input.bedrooms < 1 ||
    input.bedrooms > 12
  ) {
    return {
      valid: false,
      error: "Bedrooms must be between 1 and 12.",
    };
  }

  if (
    !Number.isInteger(input.parkingCount) ||
    input.parkingCount < 0 ||
    input.parkingCount > 6 ||
    !Number.isInteger(input.balconyCount) ||
    input.balconyCount < 0 ||
    input.balconyCount > 8
  ) {
    return {
      valid: false,
      error: "Parking (0–6) and balcony (0–8) counts must be valid whole numbers.",
    };
  }

  const pkg = config.packages.find((p) => p.id === input.packageId);
  const city = config.cities.find((c) => c.id === input.cityId);
  if (!pkg || !city) {
    return {
      valid: false,
      error: "Selected city or construction package is invalid.",
    };
  }

  const plotAreaSqFt = Math.round(input.plotLengthFt * input.plotWidthFt);
  const baseBuiltUpSqFt = Math.round(
    plotAreaSqFt * config.floorCoverageRatio * input.floors,
  );
  const parkingAreaSqFt = input.parkingCount * config.parkingSqFtPerUnit;
  const balconyAreaSqFt = input.balconyCount * config.balconySqFtPerUnit;
  const estimatedConstructionAreaSqFt =
    baseBuiltUpSqFt + parkingAreaSqFt + balconyAreaSqFt;

  const indicativeRatePerSqFt = Math.round(
    pkg.illustrativeBaseRateInrPerSqFt * city.multiplier,
  );
  const estimatedTotalCostInr =
    estimatedConstructionAreaSqFt * indicativeRatePerSqFt;

  let allocated = 0;
  const breakdown: CostBreakdownItem[] = config.categoryShares.map(
    (share, idx) => {
      const isLast = idx === config.categoryShares.length - 1;
      const amountInr = isLast
        ? estimatedTotalCostInr - allocated
        : Math.round((estimatedTotalCostInr * share.percentage) / 100);
      allocated += amountInr;
      return {
        id: share.id,
        label: share.label,
        percentage: share.percentage,
        amountInr,
      };
    },
  );

  return {
    valid: true,
    plotAreaSqFt,
    baseBuiltUpSqFt,
    parkingAreaSqFt,
    balconyAreaSqFt,
    estimatedConstructionAreaSqFt,
    indicativeRatePerSqFt,
    estimatedTotalCostInr,
    cityName: city.name,
    packageName: pkg.name,
    breakdown,
  };
}
