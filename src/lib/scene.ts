export type WallSide = "N" | "S" | "E" | "W";
export type Facing = "N" | "S" | "E" | "W";
export type RoomType =
  | "living"
  | "dining"
  | "kitchen"
  | "bedroom"
  | "bathroom"
  | "stair"
  | "sitout"
  | "pooja"
  | "balcony"
  | "parking";

export type CostTier = "basic" | "standard" | "premium";

export interface Opening {
  wall: WallSide;
  /** Offset in feet measured from the wall's start (W edge for N/S walls, S edge for E/W walls). */
  pos: number;
  /** Opening width in feet. */
  w: number;
  /** Optional sill height in feet (windows default to 3 ft, doors to 0 ft). */
  sillFt?: number;
  /** Optional opening height in feet (doors default to 7 ft, windows to 4 ft). */
  h?: number;
}

export interface RoomJSON {
  id: string;
  label: string;
  type: RoomType;
  /** X position in feet from SW plot corner. */
  x: number;
  /** Y position in feet from SW plot corner. */
  y: number;
  /** Width (East-West) in feet. */
  w: number;
  /** Depth (North-South) in feet. */
  d: number;
  doors: Opening[];
  windows: Opening[];
}

export interface FloorJSON {
  level: number;
  label?: string;
  heightFt: number;
  rooms: RoomJSON[];
}

export interface StylePalette {
  id: string;
  name: string;
  swatch: string;
  plasterHex: string;
  accentHex: string;
  trimHex: string;
  note: string;
}

export interface SceneJSON {
  version: 1;
  plot: {
    w: number;
    d: number;
    facing: Facing;
    corner: boolean;
  };
  floors: FloorJSON[];
  style: {
    theme: "modern" | "minimal" | "courtyard";
    frontColour: string;
    vastu: "basic" | "off";
  };
  estimate: {
    tier: CostTier;
    ratePerSqft: number;
  };
}

export const FRONT_PALETTES: Record<string, StylePalette> = {
  cream: {
    id: "cream",
    name: "Warm Cream",
    swatch: "#EFE6D8",
    plasterHex: "#EFE6D8",
    accentHex: "#B85A3A",
    trimHex: "#3C3834",
    note: "Limestone plaster + terracotta reveal",
  },
  sandstone: {
    id: "sandstone",
    name: "Jaipur Sand",
    swatch: "#DFC8AC",
    plasterHex: "#DFC8AC",
    accentHex: "#7A4B32",
    trimHex: "#2F2B28",
    note: "Sun-baked sand + teakwood fascia",
  },
  sage: {
    id: "sage",
    name: "Courtyard Sage",
    swatch: "#D7DFD4",
    plasterHex: "#D7DFD4",
    accentHex: "#4E6352",
    trimHex: "#2D332E",
    note: "Muted mineral green + charcoal frame",
  },
  chalk: {
    id: "chalk",
    name: "Modern Chalk",
    swatch: "#F1F0EC",
    plasterHex: "#F1F0EC",
    accentHex: "#4D555E",
    trimHex: "#1E2226",
    note: "Crisp white + slate concrete band",
  },
};

export const ROOM_FILL: Record<RoomType, string> = {
  living: "#F8FAFC",
  dining: "#F1F5F9",
  kitchen: "#ECFDF5",
  bedroom: "#F4F6F9",
  bathroom: "#E6F4F1",
  stair: "#E2E8F0",
  sitout: "#ECFEFF",
  pooja: "#FEFCE8",
  balcony: "#E0F2FE",
  parking: "#E5E7EB",
};

/**
 * Single source of truth for the Phase 0 landing demo (30×50 ft East-facing 2BHK).
 * Origin (0, 0) is the South-West plot corner; X grows East, Y grows North; units in feet.
 * Every enclosed room sits cleanly inside [2..24] × [4..46] = 924 sq ft built-up footprint.
 */
export const SAMPLE_SCENE: SceneJSON = {
  version: 1,
  plot: {
    w: 30,
    d: 50,
    facing: "E",
    corner: false,
  },
  floors: [
    {
      level: 0,
      heightFt: 10.5,
      rooms: [
        {
          id: "master_bed",
          label: "Master Bedroom",
          type: "bedroom",
          x: 2,
          y: 4,
          w: 12,
          d: 12,
          doors: [
            { wall: "N", pos: 8.5, w: 3 },
            { wall: "N", pos: 2, w: 2.5 },
          ],
          windows: [
            { wall: "S", pos: 3.5, w: 5 },
            { wall: "W", pos: 4, w: 4 },
          ],
        },
        {
          id: "kitchen",
          label: "Kitchen",
          type: "kitchen",
          x: 14,
          y: 4,
          w: 10,
          d: 12,
          doors: [{ wall: "N", pos: 2.5, w: 3 }],
          windows: [
            { wall: "E", pos: 3.5, w: 4.5, sillFt: 3.5, h: 3.5 },
            { wall: "S", pos: 3, w: 4, sillFt: 3.5, h: 3.5 },
          ],
        },
        {
          id: "master_bath",
          label: "Attached Bath",
          type: "bathroom",
          x: 2,
          y: 16,
          w: 6,
          d: 6,
          doors: [{ wall: "S", pos: 2, w: 2.5 }],
          windows: [{ wall: "W", pos: 2, w: 2, sillFt: 5, h: 2 }],
        },
        {
          id: "common_bath",
          label: "Common Bath",
          type: "bathroom",
          x: 2,
          y: 22,
          w: 6,
          d: 6,
          doors: [{ wall: "E", pos: 2.5, w: 2.5 }],
          windows: [{ wall: "W", pos: 2, w: 2, sillFt: 5, h: 2 }],
        },
        {
          id: "dining",
          label: "Dining Hall",
          type: "dining",
          x: 8,
          y: 16,
          w: 16,
          d: 8,
          doors: [],
          windows: [{ wall: "E", pos: 2, w: 4 }],
        },
        {
          id: "living",
          label: "Living Hall",
          type: "living",
          x: 8,
          y: 24,
          w: 16,
          d: 10,
          doors: [
            { wall: "E", pos: 3, w: 3.5 },
            { wall: "N", pos: 8.5, w: 3.5 },
          ],
          windows: [{ wall: "E", pos: 7, w: 2.2 }],
        },
        {
          id: "stair",
          label: "Staircase",
          type: "stair",
          x: 2,
          y: 28,
          w: 6,
          d: 6,
          doors: [{ wall: "E", pos: 1.5, w: 3 }],
          windows: [{ wall: "W", pos: 1.5, w: 3, sillFt: 4, h: 4 }],
        },
        {
          id: "bedroom_2",
          label: "Guest Bedroom",
          type: "bedroom",
          x: 2,
          y: 34,
          w: 12,
          d: 12,
          doors: [{ wall: "E", pos: 2, w: 3 }],
          windows: [
            { wall: "N", pos: 3.5, w: 5 },
            { wall: "W", pos: 4, w: 4 },
          ],
        },
        {
          id: "sitout",
          label: "Porch / Sit-out",
          type: "sitout",
          x: 14,
          y: 34,
          w: 10,
          d: 12,
          doors: [],
          windows: [],
        },
      ],
    },
  ],
  style: {
    theme: "modern",
    frontColour: "cream",
    vastu: "basic",
  },
  estimate: {
    tier: "standard",
    ratePerSqft: 1850,
  },
};

export interface BuildStage {
  id: string;
  index: number;
  shortLabel: string;
  title: string;
  subtitle: string;
  detail: string;
  metricLabel: string;
  metricValue: string;
}

export const BUILD_STAGES: BuildStage[] = [
  {
    id: "plot",
    index: 0,
    shortLabel: "Plot",
    title: "Plot & Orientation",
    subtitle: "30 × 50 ft East-facing lot",
    detail:
      "Every design begins with exact plot boundaries in feet, road frontage, and setback lines around the footprint.",
    metricLabel: "Plot Area",
    metricValue: "1,500 sq ft",
  },
  {
    id: "blueprint",
    index: 1,
    shortLabel: "Plan",
    title: "2D Blueprint Lines",
    subtitle: "Single Scene JSON layout",
    detail:
      "Room walls, door swings, and window spans project straight onto the plot. Edit one number, both 2D and 3D move together.",
    metricLabel: "Built-up GF",
    metricValue: "924 sq ft",
  },
  {
    id: "foundation",
    index: 2,
    shortLabel: "Plinth",
    title: "Foundation & Plinth",
    subtitle: "2.5 ft raised damp-proof plinth",
    detail:
      "PCC bed and plinth slab lift the floor cleanly above road level, with a stepping apron toward the main porch.",
    metricLabel: "Footing Grid",
    metricValue: "12 RCC pads",
  },
  {
    id: "columns",
    index: 3,
    shortLabel: "Columns",
    title: "RCC Column Frame",
    subtitle: "Beams & structural grid rise",
    detail:
      "Conceptual column-and-beam rhythm aligns across room corners so future floors stay clean. Structural design still needs an engineer.",
    metricLabel: "Columns",
    metricValue: "12 × (9×12\")",
  },
  {
    id: "walls",
    index: 4,
    shortLabel: "Walls",
    title: "Brickwork & Openings",
    subtitle: "Extruded walls with real cutouts",
    detail:
      "9-inch exterior walls and partition blocks rise with true door and window openings carved directly from the Scene JSON.",
    metricLabel: "Est. Bricks",
    metricValue: "~16,600 pcs",
  },
  {
    id: "slab",
    index: 5,
    shortLabel: "Slab",
    title: "Roof Slab & Parapet",
    subtitle: "Cantilever shade & mumty stair",
    detail:
      "A crisp flat slab caps the rooms, paired with parapet walls, stair mumty tower, pergola sit-out beam, and overhead water tank.",
    metricLabel: "Clear Height",
    metricValue: "10.5 ft",
  },
  {
    id: "paint",
    index: 6,
    shortLabel: "Paint",
    title: "Exterior Finish",
    subtitle: "Plaster palette & compound wall",
    detail:
      "Warm limestone plaster, terracotta reveals, boundary wall, and sliding front gate complete the street elevation.",
    metricLabel: "Theme",
    metricValue: "Modern Indian",
  },
  {
    id: "fittings",
    index: 7,
    shortLabel: "Fittings",
    title: "Glazing & Courtyard",
    subtitle: "Frames, glass, trees & paving",
    detail:
      "Teak doors, tinted window glazing, driveway pavers, low-poly garden trees, and warm facade sconces bring scale to life.",
    metricLabel: "Openings",
    metricValue: "7 Doors · 9 Win",
  },
  {
    id: "interior",
    index: 8,
    shortLabel: "Inside",
    title: "Inside Living Room",
    subtitle: "Roof cutaway & furnished view",
    detail:
      "The roof lifts smoothly away and the camera glides inside to reveal the sofa lounge, TV wall, dining table, kitchen counter, and warm dusk lighting.",
    metricLabel: "Est. Range",
    metricValue: "₹15.4–18.8 L",
  },
];

export function getBuiltUpAreaSqft(scene: SceneJSON): number {
  return scene.floors.reduce(
    (sum, floor) => sum + floor.rooms.reduce((rs, r) => rs + r.w * r.d, 0),
    0
  );
}

export function getEnclosedAreaSqft(scene: SceneJSON): number {
  return scene.floors.reduce(
    (sum, floor) =>
      sum +
      floor.rooms
        .filter((r) => r.type !== "sitout")
        .reduce((rs, r) => rs + r.w * r.d, 0),
    0
  );
}

export function getPalette(frontColour: string): StylePalette {
  return FRONT_PALETTES[frontColour] ?? FRONT_PALETTES.cream;
}
