import type { CostTier } from "./scene";

export interface TierConfig {
  id: CostTier;
  label: string;
  ratePerSqft: number;
  summary: string;
}

/**
 * Editable planning rates (₹/sq ft built-up, Dec 2026 indicative India urban/semi-urban thumb rules).
 * Displayed strictly as non-binding ranges — never as contractor quotations.
 */
export const COST_TIERS: Record<CostTier, TierConfig> = {
  basic: {
    id: "basic",
    label: "Basic",
    ratePerSqft: 1450,
    summary: "Standard tiles, economy CP fittings, emulsion paint.",
  },
  standard: {
    id: "standard",
    label: "Standard",
    ratePerSqft: 1850,
    summary: "Vitrified flooring, modular kitchen base, branded sanitaryware.",
  },
  premium: {
    id: "premium",
    label: "Premium",
    ratePerSqft: 2400,
    summary: "Large-format stone/tile, teak main door, false ceiling & exterior cladding.",
  },
};

export interface CostBreakdown {
  areaSqft: number;
  ratePerSqft: number;
  baseInr: number;
  lowInr: number;
  highInr: number;
  materials: {
    name: string;
    quantity: string;
    thumbRule: string;
  }[];
}

export function calculateCostEstimate(areaSqft: number, ratePerSqft: number): CostBreakdown {
  const baseInr = Math.round(areaSqft * ratePerSqft);
  const lowInr = Math.round(baseInr * 0.9);
  const highInr = Math.round(baseInr * 1.1);

  return {
    areaSqft,
    ratePerSqft,
    baseInr,
    lowInr,
    highInr,
    materials: [
      {
        name: "Cement (50 kg bags)",
        quantity: `${Math.round(areaSqft * 0.4).toLocaleString("en-IN")} bags`,
        thumbRule: "0.4 bags / sq ft",
      },
      {
        name: "Reinforcement Steel",
        quantity: `${Math.round(areaSqft * 3.8).toLocaleString("en-IN")} kg`,
        thumbRule: "3.8 kg / sq ft",
      },
      {
        name: "Bricks (standard 9\")",
        quantity: `${Math.round(areaSqft * 18).toLocaleString("en-IN")} pcs`,
        thumbRule: "18 bricks / sq ft",
      },
      {
        name: "Sand (fine aggregate)",
        quantity: `${Math.round(areaSqft * 1.8).toLocaleString("en-IN")} cft`,
        thumbRule: "1.8 cft / sq ft",
      },
      {
        name: "Aggregate (20 mm / 10 mm)",
        quantity: `${Math.round(areaSqft * 1.35).toLocaleString("en-IN")} cft`,
        thumbRule: "1.35 cft / sq ft",
      },
    ],
  };
}

export function formatLakhs(amountInr: number): string {
  const lakhs = amountInr / 100000;
  return `₹${lakhs.toFixed(1)} L`;
}
