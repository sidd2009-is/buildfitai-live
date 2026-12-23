import type { CostTier, SceneJSON } from "./scene";
import { buildColumnGrid, buildWallSegments, isOpenRoomType } from "./geometry";

export type BoqItemKey =
  | "cement"
  | "steel"
  | "bricks"
  | "sand"
  | "aggregate"
  | "labour"
  | "flooring"
  | "paint"
  | "electrical"
  | "plumbing"
  | "doorsWindows";

/**
 * Single indicative baseline rate card (₹, Standard finish, Dec 2026 rough India thumb rules).
 * Deliberately NOT city-wise — users can edit any unit rate or the overall ₹/sq ft rate directly.
 */
export const DEFAULT_BOQ_RATES: Record<BoqItemKey, number> = {
  cement: 395, // per 50 kg bag
  steel: 69, // per kg
  bricks: 9.5, // per standard brick
  sand: 66, // per cft
  aggregate: 45, // per cft
  labour: 325, // per effective sq ft
  flooring: 125, // per sq ft incl. laying
  paint: 38, // per painted sq ft
  electrical: 120, // per enclosed sq ft
  plumbing: 35000, // per wet area (bath/kitchen)
  doorsWindows: 15000, // avg per door/window opening incl. frame
};

export const TIER_FINISH_MULTIPLIER: Record<CostTier, number> = {
  basic: 0.82,
  standard: 1.0,
  premium: 1.28,
};

export interface BoqMetrics {
  enclosedSqft: number;
  openSqft: number;
  totalBuiltUpSqft: number;
  effectiveAreaSqft: number;
  exteriorWallLengthFt: number;
  interiorWallLengthFt: number;
  netWallAreaSqft: number;
  paintedAreaSqft: number;
  openingAreaSqft: number;
  columnCount: number;
  doorCount: number;
  windowCount: number;
  roomCount: number;
  wetAreaCount: number;
  floorCount: number;
}

export interface BoqLineItem {
  key: BoqItemKey;
  category: string;
  quantity: number;
  unit: string;
  unitRate: number;
  amountInr: number;
  basis: string;
}

export interface BoqResult {
  metrics: BoqMetrics;
  items: BoqLineItem[];
  totalInr: number;
  lowInr: number;
  highInr: number;
  impliedRatePerSqft: number;
  assumptions: string[];
}

export function extractBoqMetrics(scene: SceneJSON): BoqMetrics {
  let enclosedSqft = 0;
  let openSqft = 0;
  let exteriorWallLengthFt = 0;
  let interiorWallLengthFt = 0;
  let grossWallAreaSqft = 0;
  let openingAreaSqft = 0;
  let columnCount = 0;
  let doorCount = 0;
  let windowCount = 0;
  let roomCount = 0;
  let wetAreaCount = 0;

  for (let fi = 0; fi < scene.floors.length; fi++) {
    const fl = scene.floors[fi];
    for (const room of fl.rooms) {
      roomCount += 1;
      const area = room.w * room.d;
      if (isOpenRoomType(room.type)) {
        openSqft += area;
      } else {
        enclosedSqft += area;
      }
      if (room.type === "bathroom" || room.type === "kitchen") {
        wetAreaCount += 1;
      }
      doorCount += room.doors.length;
      windowCount += room.windows.length;
    }

    const segs = buildWallSegments(scene, fi);
    columnCount += buildColumnGrid(scene, fi).length;
    for (const seg of segs) {
      const len = Math.max(0, seg.end - seg.start);
      if (seg.isExterior) exteriorWallLengthFt += len;
      else interiorWallLengthFt += len;
      grossWallAreaSqft += len * fl.heightFt;
      for (const op of seg.openings) {
        openingAreaSqft += Math.max(0, op.end - op.start) * op.heightFt;
      }
    }
  }

  const totalBuiltUpSqft = Math.round(enclosedSqft + openSqft);
  const effectiveAreaSqft = Math.round(enclosedSqft + openSqft * 0.65);
  const netWallAreaSqft = Math.max(0, Math.round(grossWallAreaSqft - openingAreaSqft));
  const paintedAreaSqft = Math.round(netWallAreaSqft * 2);

  return {
    enclosedSqft: Math.round(enclosedSqft),
    openSqft: Math.round(openSqft),
    totalBuiltUpSqft,
    effectiveAreaSqft,
    exteriorWallLengthFt: Math.round(exteriorWallLengthFt * 10) / 10,
    interiorWallLengthFt: Math.round(interiorWallLengthFt * 10) / 10,
    netWallAreaSqft,
    paintedAreaSqft,
    openingAreaSqft: Math.round(openingAreaSqft),
    columnCount,
    doorCount,
    windowCount,
    roomCount,
    wetAreaCount: Math.max(1, wetAreaCount),
    floorCount: scene.floors.length,
  };
}

/**
 * Computes a simple, transparent, geometry-driven itemised BOQ directly from the actual plan
 * (no city selector / no city-wise rate tables). Supports optional per-item rate overrides.
 */
export function computeItemisedBoq(
  scene: SceneJSON,
  tier: CostTier,
  rateOverrides: Partial<Record<BoqItemKey, number>> = {}
): BoqResult {
  const m = extractBoqMetrics(scene);
  const mult = TIER_FINISH_MULTIPLIER[tier];

  const r = (key: BoqItemKey, scaleWithTier = false): number => {
    if (rateOverrides[key] !== undefined && Number.isFinite(rateOverrides[key])) {
      return Math.max(0, rateOverrides[key]!);
    }
    const base = DEFAULT_BOQ_RATES[key] * 0.95; // calibrated to Rs 1,850/sq ft landing estimator
    return scaleWithTier ? Math.round(base * mult) : base;
  };

  const openingCount = m.doorCount + m.windowCount;
  const totalWallLen = m.exteriorWallLengthFt + m.interiorWallLengthFt;
  const extShare = totalWallLen > 0 ? m.exteriorWallLengthFt / totalWallLen : 0.6;
  const brickQty = Math.round(
    m.netWallAreaSqft * (extShare * 9.8 + (1 - extShare) * 5.0) * 1.05
  );
  const steelPerSqft = 3.4 + (m.floorCount - 1) * 0.35;
  const steelQty = Math.round(m.effectiveAreaSqft * steelPerSqft + m.columnCount * 42);
  const cementQty = Math.round(m.effectiveAreaSqft * 0.34 + m.netWallAreaSqft * 0.055);
  const sandQty = Math.round(m.effectiveAreaSqft * 1.35 + m.netWallAreaSqft * 0.25);
  const aggregateQty = Math.round(m.effectiveAreaSqft * 1.25 + m.columnCount * 6.5);

  const items: BoqLineItem[] = [
    {
      key: "cement",
      category: "Cement (50 kg bags)",
      quantity: cementQty,
      unit: "bags",
      unitRate: r("cement"),
      amountInr: Math.round(cementQty * r("cement")),
      basis: `${m.effectiveAreaSqft} sf eff. + ${m.netWallAreaSqft} sf net wall`,
    },
    {
      key: "steel",
      category: "TMT Reinforcement Steel",
      quantity: steelQty,
      unit: "kg",
      unitRate: r("steel"),
      amountInr: Math.round(steelQty * r("steel")),
      basis: `${steelPerSqft.toFixed(2)} kg/sf + ${m.columnCount} cols × 42 kg`,
    },
    {
      key: "bricks",
      category: "Bricks / Masonry Units",
      quantity: brickQty,
      unit: "pcs",
      unitRate: r("bricks"),
      amountInr: Math.round(brickQty * r("bricks")),
      basis: `${m.exteriorWallLengthFt}' ext (9") + ${m.interiorWallLengthFt}' int (4.5"), −${m.openingAreaSqft} sf op.`,
    },
    {
      key: "sand",
      category: "Sand (Fine Aggregate)",
      quantity: sandQty,
      unit: "cft",
      unitRate: r("sand"),
      amountInr: Math.round(sandQty * r("sand")),
      basis: "Concrete + mortar + plaster",
    },
    {
      key: "aggregate",
      category: "Aggregate (10/20 mm)",
      quantity: aggregateQty,
      unit: "cft",
      unitRate: r("aggregate"),
      amountInr: Math.round(aggregateQty * r("aggregate")),
      basis: `RCC slab + footings + ${m.columnCount} cols`,
    },
    {
      key: "labour",
      category: "Civil Construction Labour",
      quantity: m.effectiveAreaSqft,
      unit: "sq ft",
      unitRate: r("labour", true),
      amountInr: Math.round(m.effectiveAreaSqft * r("labour", true)),
      basis: `Enclosed ${m.enclosedSqft} sf + 65% open ${m.openSqft} sf`,
    },
    {
      key: "flooring",
      category: "Flooring, Tile & Skirting",
      quantity: m.totalBuiltUpSqft,
      unit: "sq ft",
      unitRate: r("flooring", true),
      amountInr: Math.round(m.totalBuiltUpSqft * r("flooring", true)),
      basis: `All ${m.roomCount} rooms across ${m.floorCount}F`,
    },
    {
      key: "paint",
      category: "Wall Putty & Paint",
      quantity: m.paintedAreaSqft,
      unit: "sq ft",
      unitRate: r("paint", true),
      amountInr: Math.round(m.paintedAreaSqft * r("paint", true)),
      basis: `2 faces × ${m.netWallAreaSqft} sf net wall`,
    },
    {
      key: "electrical",
      category: "Electrical Wiring & Fittings",
      quantity: m.enclosedSqft || m.totalBuiltUpSqft,
      unit: "sq ft",
      unitRate: r("electrical", true),
      amountInr: Math.round((m.enclosedSqft || m.totalBuiltUpSqft) * r("electrical", true)),
      basis: `${m.roomCount} rooms enclosed wiring basis`,
    },
    {
      key: "plumbing",
      category: "Plumbing & Sanitaryware",
      quantity: m.wetAreaCount,
      unit: "sets",
      unitRate: r("plumbing", true),
      amountInr: Math.round(m.wetAreaCount * r("plumbing", true)),
      basis: `${m.wetAreaCount} bath/kitchen wet area(s)`,
    },
    {
      key: "doorsWindows",
      category: "Doors, Windows & Frames",
      quantity: openingCount,
      unit: "nos",
      unitRate: r("doorsWindows", true),
      amountInr: Math.round(openingCount * r("doorsWindows", true)),
      basis: `${m.doorCount} door(s) + ${m.windowCount} window(s) in plan`,
    },
  ];

  const totalInr = items.reduce((s, it) => s + it.amountInr, 0);
  const lowInr = Math.round(totalInr * 0.9);
  const highInr = Math.round(totalInr * 1.1);
  const impliedRatePerSqft =
    m.totalBuiltUpSqft > 0 ? Math.round(totalInr / m.totalBuiltUpSqft) : 0;

  return {
    metrics: m,
    items,
    totalInr,
    lowInr,
    highInr,
    impliedRatePerSqft,
    assumptions: [
      "Simple indicative estimate from actual plan geometry — NOT a contractor quotation or approved BOQ.",
      `Wall quantities use deduplicated 3D segments (${m.exteriorWallLengthFt}' exterior at 9", ${m.interiorWallLengthFt}' interior at 4.5") minus ${m.openingAreaSqft} sf door/window openings, plus 5% brick wastage.`,
      "Excludes land cost, compound wall, septic/borewell, solar, municipal fees, architect fees, GST, and special soil foundations.",
      "±10% range reflects material/brand variance. Edit the overall ₹/sq ft rate or any unit rate above to match local quotes.",
    ],
  };
}
