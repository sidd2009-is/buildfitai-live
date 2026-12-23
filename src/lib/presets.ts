import { SAMPLE_SCENE, type Opening, type RoomJSON, type SceneJSON } from "./scene";

export interface PresetMeta {
  id: string;
  label: string;
  tagline: string;
  bhk: string;
  scene: SceneJSON;
}

const SMALL_1BHK: SceneJSON = {
  version: 1,
  plot: { w: 20, d: 30, facing: "E", corner: false },
  floors: [
    {
      level: 0,
      heightFt: 10,
      rooms: [
        {
          id: "bedroom_1",
          label: "Bedroom",
          type: "bedroom",
          x: 2,
          y: 3,
          w: 10,
          d: 11,
          doors: [{ wall: "N", pos: 6, w: 3 }],
          windows: [
            { wall: "W", pos: 3, w: 4 },
            { wall: "S", pos: 3, w: 4 },
          ],
        },
        {
          id: "kitchen",
          label: "Kitchen",
          type: "kitchen",
          x: 12,
          y: 3,
          w: 6,
          d: 11,
          doors: [{ wall: "N", pos: 1.5, w: 3 }],
          windows: [
            { wall: "E", pos: 3, w: 4, sillFt: 3.5, h: 3.5 },
            { wall: "S", pos: 1.5, w: 3, sillFt: 3.5, h: 3.5 },
          ],
        },
        {
          id: "bath_1",
          label: "Bathroom",
          type: "bathroom",
          x: 2,
          y: 14,
          w: 5,
          d: 6,
          doors: [{ wall: "E", pos: 1.5, w: 2.5 }],
          windows: [{ wall: "W", pos: 2, w: 2, sillFt: 5, h: 2 }],
        },
        {
          id: "living",
          label: "Living Hall",
          type: "living",
          x: 7,
          y: 14,
          w: 11,
          d: 10,
          doors: [
            { wall: "E", pos: 3, w: 3.5 },
            { wall: "N", pos: 4, w: 3 },
          ],
          windows: [{ wall: "E", pos: 7, w: 2.2 }],
        },
        {
          id: "stair",
          label: "Staircase",
          type: "stair",
          x: 2,
          y: 20,
          w: 5,
          d: 7,
          doors: [{ wall: "E", pos: 1, w: 2.5 }],
          windows: [{ wall: "W", pos: 2, w: 3, sillFt: 4, h: 4 }],
        },
        {
          id: "sitout",
          label: "Porch / Sit-out",
          type: "sitout",
          x: 7,
          y: 24,
          w: 11,
          d: 3,
          doors: [],
          windows: [],
        },
      ],
    },
  ],
  style: { theme: "minimal", frontColour: "chalk", vastu: "basic" },
  estimate: { tier: "basic", ratePerSqft: 1450 },
};

const FAMILY_3BHK: SceneJSON = {
  version: 1,
  plot: { w: 35, d: 50, facing: "E", corner: false },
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
          w: 13,
          d: 12,
          doors: [
            { wall: "N", pos: 8.5, w: 3 },
            { wall: "N", pos: 2, w: 2.5 },
          ],
          windows: [
            { wall: "S", pos: 4, w: 5 },
            { wall: "W", pos: 4, w: 4 },
          ],
        },
        {
          id: "kitchen",
          label: "Kitchen",
          type: "kitchen",
          x: 15,
          y: 4,
          w: 14,
          d: 12,
          doors: [{ wall: "N", pos: 3, w: 3 }],
          windows: [
            { wall: "E", pos: 3.5, w: 5, sillFt: 3.5, h: 3.5 },
            { wall: "S", pos: 4.5, w: 4, sillFt: 3.5, h: 3.5 },
          ],
        },
        {
          id: "master_bath",
          label: "Attached Bath",
          type: "bathroom",
          x: 2,
          y: 16,
          w: 6,
          d: 8,
          doors: [{ wall: "S", pos: 2, w: 2.5 }],
          windows: [{ wall: "W", pos: 3, w: 2, sillFt: 5, h: 2 }],
        },
        {
          id: "dining",
          label: "Dining Hall",
          type: "dining",
          x: 8,
          y: 16,
          w: 15,
          d: 8,
          doors: [],
          windows: [],
        },
        {
          id: "pooja",
          label: "Pooja Room",
          type: "pooja",
          x: 23,
          y: 16,
          w: 6,
          d: 8,
          doors: [{ wall: "W", pos: 2.5, w: 2.5 }],
          windows: [{ wall: "E", pos: 2.5, w: 2.5, sillFt: 4, h: 3 }],
        },
        {
          id: "common_bath",
          label: "Common Bath",
          type: "bathroom",
          x: 2,
          y: 24,
          w: 6,
          d: 5,
          doors: [{ wall: "E", pos: 1.5, w: 2.5 }],
          windows: [{ wall: "W", pos: 1.5, w: 2, sillFt: 5, h: 2 }],
        },
        {
          id: "stair",
          label: "Staircase",
          type: "stair",
          x: 2,
          y: 29,
          w: 6,
          d: 5,
          doors: [{ wall: "E", pos: 1.2, w: 2.5 }],
          windows: [{ wall: "W", pos: 1.2, w: 2.5, sillFt: 4, h: 4 }],
        },
        {
          id: "living",
          label: "Living Hall",
          type: "living",
          x: 8,
          y: 24,
          w: 21,
          d: 10,
          doors: [
            { wall: "E", pos: 3, w: 3.5 },
            { wall: "N", pos: 15.5, w: 3.5 },
          ],
          windows: [{ wall: "E", pos: 7, w: 2.5 }],
        },
        {
          id: "bedroom_2",
          label: "Bedroom 2",
          type: "bedroom",
          x: 2,
          y: 34,
          w: 10,
          d: 12,
          doors: [{ wall: "S", pos: 6.5, w: 3 }],
          windows: [
            { wall: "N", pos: 2.5, w: 4.5 },
            { wall: "W", pos: 4, w: 4 },
          ],
        },
        {
          id: "bedroom_3",
          label: "Bedroom 3",
          type: "bedroom",
          x: 12,
          y: 34,
          w: 10,
          d: 12,
          doors: [{ wall: "S", pos: 3.5, w: 3 }],
          windows: [{ wall: "N", pos: 2.5, w: 4.5 }],
        },
        {
          id: "sitout",
          label: "Porch / Sit-out",
          type: "sitout",
          x: 22,
          y: 34,
          w: 7,
          d: 12,
          doors: [],
          windows: [],
        },
      ],
    },
  ],
  style: { theme: "modern", frontColour: "sandstone", vastu: "basic" },
  estimate: { tier: "standard", ratePerSqft: 1850 },
};

const NORTH_VILLA: SceneJSON = {
  version: 1,
  plot: { w: 30, d: 40, facing: "N", corner: false },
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
          y: 3,
          w: 13,
          d: 12,
          doors: [
            { wall: "N", pos: 8.5, w: 3 },
            { wall: "N", pos: 2, w: 2.5 },
          ],
          windows: [
            { wall: "S", pos: 4, w: 5 },
            { wall: "W", pos: 4, w: 4 },
          ],
        },
        {
          id: "bedroom_2",
          label: "Guest Bedroom",
          type: "bedroom",
          x: 15,
          y: 3,
          w: 13,
          d: 12,
          doors: [{ wall: "N", pos: 2, w: 3 }],
          windows: [
            { wall: "S", pos: 4, w: 5 },
            { wall: "E", pos: 4, w: 4 },
          ],
        },
        {
          id: "master_bath",
          label: "Attached Bath",
          type: "bathroom",
          x: 2,
          y: 15,
          w: 6,
          d: 6,
          doors: [{ wall: "S", pos: 2, w: 2.5 }],
          windows: [{ wall: "W", pos: 2, w: 2, sillFt: 5, h: 2 }],
        },
        {
          id: "dining",
          label: "Dining Hall",
          type: "dining",
          x: 8,
          y: 15,
          w: 14,
          d: 6,
          doors: [],
          windows: [],
        },
        {
          id: "common_bath",
          label: "Common Bath",
          type: "bathroom",
          x: 22,
          y: 15,
          w: 6,
          d: 6,
          doors: [{ wall: "W", pos: 1.5, w: 2.5 }],
          windows: [{ wall: "E", pos: 2, w: 2, sillFt: 5, h: 2 }],
        },
        {
          id: "kitchen",
          label: "Kitchen",
          type: "kitchen",
          x: 2,
          y: 21,
          w: 9,
          d: 12,
          doors: [{ wall: "E", pos: 2.5, w: 3 }],
          windows: [
            { wall: "W", pos: 3.5, w: 4.5, sillFt: 3.5, h: 3.5 },
            { wall: "N", pos: 2.5, w: 4, sillFt: 3.5, h: 3.5 },
          ],
        },
        {
          id: "living",
          label: "Living Hall",
          type: "living",
          x: 11,
          y: 21,
          w: 11,
          d: 12,
          doors: [
            { wall: "N", pos: 3.5, w: 3.5 },
            { wall: "E", pos: 5, w: 3 },
          ],
          windows: [{ wall: "N", pos: 7.5, w: 2.5 }],
        },
        {
          id: "sitout",
          label: "Porch / Sit-out",
          type: "sitout",
          x: 22,
          y: 21,
          w: 6,
          d: 12,
          doors: [],
          windows: [],
        },
      ],
    },
  ],
  style: { theme: "courtyard", frontColour: "sage", vastu: "basic" },
  estimate: { tier: "standard", ratePerSqft: 1850 },
};

const DUPLEX_2F: SceneJSON = {
  version: 1,
  plot: { w: 30, d: 50, facing: "E", corner: false },
  floors: [
    {
      level: 0,
      label: "Ground Floor",
      heightFt: 10.5,
      rooms: cloneScene(SAMPLE_SCENE).floors[0].rooms,
    },
    {
      level: 1,
      label: "First Floor",
      heightFt: 10,
      rooms: [
        {
          id: "ff_bed_1",
          label: "Master Suite",
          type: "bedroom",
          x: 2,
          y: 4,
          w: 12,
          d: 12,
          doors: [
            { wall: "N", pos: 2, w: 2.5 },
            { wall: "N", pos: 8, w: 3 },
          ],
          windows: [
            { wall: "S", pos: 3.5, w: 5 },
            { wall: "W", pos: 4, w: 4 },
          ],
        },
        {
          id: "ff_study",
          label: "Study / Home Office",
          type: "bedroom",
          x: 14,
          y: 4,
          w: 10,
          d: 12,
          doors: [{ wall: "N", pos: 2.5, w: 3 }],
          windows: [
            { wall: "E", pos: 3.5, w: 4.5 },
            { wall: "S", pos: 3, w: 4 },
          ],
        },
        {
          id: "ff_bath_1",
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
          id: "ff_bath_2",
          label: "Common Bath",
          type: "bathroom",
          x: 2,
          y: 22,
          w: 6,
          d: 6,
          doors: [{ wall: "E", pos: 1.5, w: 2.5 }],
          windows: [{ wall: "W", pos: 2, w: 2, sillFt: 5, h: 2 }],
        },
        {
          id: "ff_lounge",
          label: "Family Lounge",
          type: "living",
          x: 8,
          y: 16,
          w: 16,
          d: 12,
          doors: [{ wall: "N", pos: 6, w: 3.5 }],
          windows: [{ wall: "E", pos: 4, w: 5 }],
        },
        {
          id: "ff_stair",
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
          id: "ff_balcony",
          label: "Front Balcony",
          type: "balcony",
          x: 8,
          y: 28,
          w: 16,
          d: 6,
          doors: [],
          windows: [],
        },
        {
          id: "ff_bed_2",
          label: "Kids Bedroom",
          type: "bedroom",
          x: 2,
          y: 34,
          w: 12,
          d: 12,
          doors: [{ wall: "S", pos: 7.5, w: 3 }],
          windows: [
            { wall: "N", pos: 3.5, w: 5 },
            { wall: "W", pos: 4, w: 4 },
          ],
        },
      ],
    },
  ],
  style: { theme: "modern", frontColour: "sandstone", vastu: "basic" },
  estimate: { tier: "standard", ratePerSqft: 1850 },
};

const VILLA_3F: SceneJSON = {
  version: 1,
  plot: { w: 35, d: 50, facing: "E", corner: false },
  floors: [
    {
      level: 0,
      label: "Ground Floor",
      heightFt: 10.5,
      rooms: cloneScene(FAMILY_3BHK).floors[0].rooms,
    },
    {
      level: 1,
      label: "First Floor",
      heightFt: 10,
      rooms: [
        {
          id: "f1_master",
          label: "Master Bedroom",
          type: "bedroom",
          x: 2,
          y: 4,
          w: 14,
          d: 12,
          doors: [
            { wall: "N", pos: 2, w: 2.5 },
            { wall: "N", pos: 9.5, w: 3 },
          ],
          windows: [
            { wall: "S", pos: 4, w: 5 },
            { wall: "W", pos: 4, w: 4 },
          ],
        },
        {
          id: "f1_bed2",
          label: "Bedroom 2",
          type: "bedroom",
          x: 16,
          y: 4,
          w: 13,
          d: 12,
          doors: [{ wall: "N", pos: 3, w: 3 }],
          windows: [
            { wall: "E", pos: 3.5, w: 4.5 },
            { wall: "S", pos: 4, w: 4 },
          ],
        },
        {
          id: "f1_bath1",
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
          id: "f1_bath2",
          label: "Common Bath",
          type: "bathroom",
          x: 2,
          y: 22,
          w: 6,
          d: 6,
          doors: [{ wall: "E", pos: 1.5, w: 2.5 }],
          windows: [{ wall: "W", pos: 2, w: 2, sillFt: 5, h: 2 }],
        },
        {
          id: "f1_lounge",
          label: "Upper Living",
          type: "living",
          x: 8,
          y: 16,
          w: 21,
          d: 12,
          doors: [{ wall: "N", pos: 10, w: 3.5 }],
          windows: [{ wall: "E", pos: 4, w: 5 }],
        },
        {
          id: "f1_stair",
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
          id: "f1_balcony",
          label: "Sky Balcony",
          type: "balcony",
          x: 8,
          y: 28,
          w: 21,
          d: 6,
          doors: [],
          windows: [],
        },
      ],
    },
    {
      level: 2,
      label: "Second Floor",
      heightFt: 10,
      rooms: [
        {
          id: "f2_suite",
          label: "Guest Suite",
          type: "bedroom",
          x: 2,
          y: 16,
          w: 14,
          d: 12,
          doors: [{ wall: "E", pos: 8, w: 3 }],
          windows: [
            { wall: "W", pos: 4, w: 4 },
            { wall: "S", pos: 4, w: 5 },
          ],
        },
        {
          id: "f2_bath",
          label: "Suite Bath",
          type: "bathroom",
          x: 16,
          y: 16,
          w: 6,
          d: 6,
          doors: [{ wall: "N", pos: 2, w: 2.5 }],
          windows: [{ wall: "S", pos: 2, w: 2, sillFt: 5, h: 2 }],
        },
        {
          id: "f2_gym",
          label: "Hobby / Study",
          type: "pooja",
          x: 16,
          y: 22,
          w: 6,
          d: 6,
          doors: [{ wall: "N", pos: 1.5, w: 2.5 }],
          windows: [{ wall: "E", pos: 1.5, w: 3 }],
        },
        {
          id: "f2_stair",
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
          id: "f2_terrace",
          label: "Terrace Deck",
          type: "balcony",
          x: 8,
          y: 28,
          w: 21,
          d: 8,
          doors: [],
          windows: [],
        },
      ],
    },
  ],
  style: { theme: "modern", frontColour: "chalk", vastu: "basic" },
  estimate: { tier: "premium", ratePerSqft: 2400 },
};

export const PRESETS: PresetMeta[] = [
  {
    id: "small_1bhk",
    label: "Compact 1BHK",
    tagline: "20×30 ft · East-facing starter home",
    bhk: "1BHK",
    scene: SMALL_1BHK,
  },
  {
    id: "sample_2bhk",
    label: "Modern 2BHK",
    tagline: "30×50 ft · East-facing family plan",
    bhk: "2BHK East",
    scene: SAMPLE_SCENE,
  },
  {
    id: "family_3bhk",
    label: "Spacious 3BHK",
    tagline: "35×50 ft · East-facing with pooja room",
    bhk: "3BHK",
    scene: FAMILY_3BHK,
  },
  {
    id: "north_villa",
    label: "Courtyard 2BHK",
    tagline: "30×40 ft · North-facing compact villa",
    bhk: "2BHK North",
    scene: NORTH_VILLA,
  },
  {
    id: "duplex_2f",
    label: "Modern Duplex (G+1)",
    tagline: "30×50 ft · 2 floors with balcony",
    bhk: "Duplex G+1",
    scene: DUPLEX_2F,
  },
  {
    id: "villa_3f",
    label: "Triplex Villa (G+2)",
    tagline: "35×50 ft · 3 floors + terrace deck",
    bhk: "Triplex G+2",
    scene: VILLA_3F,
  },
];

export function cloneScene(scene: SceneJSON): SceneJSON {
  return JSON.parse(JSON.stringify(scene)) as SceneJSON;
}

function snapHalf(v: number): number {
  return Math.round(v * 2) / 2;
}

function clampOpenings(openings: Opening[], wallLen: number): Opening[] {
  return openings
    .map((op) => {
      const w = Math.min(op.w, Math.max(1.5, wallLen - 0.5));
      const pos = Math.max(0.2, Math.min(op.pos, Math.max(0.2, wallLen - w - 0.2)));
      return { ...op, pos: snapHalf(pos), w: snapHalf(w) };
    })
    .filter((op) => wallLen >= op.w + 0.3);
}

/** Ensures all door/window openings remain strictly inside their parent room walls after resizing. */
export function clampRoomOpenings(room: RoomJSON): RoomJSON {
  const fit = (op: Opening) => {
    const wallLen = op.wall === "N" || op.wall === "S" ? room.w : room.d;
    return clampOpenings([op], wallLen)[0];
  };
  return {
    ...room,
    doors: room.doors.map(fit).filter(Boolean),
    windows: room.windows.map(fit).filter(Boolean),
  };
}

/**
 * Simple proportional layout solver — adapts rooms smoothly to new plot dimensions
 * on a 0.5 ft snap grid while clamping openings cleanly within resized walls.
 */
export function scaleSceneToPlot(scene: SceneJSON, nextW: number, nextD: number): SceneJSON {
  const safeW = Math.max(15, Math.min(80, Math.round(nextW)));
  const safeD = Math.max(20, Math.min(100, Math.round(nextD)));
  const sx = safeW / scene.plot.w;
  const sy = safeD / scene.plot.d;

  return {
    ...scene,
    plot: { ...scene.plot, w: safeW, d: safeD },
    floors: scene.floors.map((floor) => ({
      ...floor,
      rooms: floor.rooms.map((room) => {
        const x = snapHalf(room.x * sx);
        const y = snapHalf(room.y * sy);
        const w = Math.max(3, snapHalf(room.w * sx));
        const d = Math.max(3, snapHalf(room.d * sy));
        return clampRoomOpenings({
          ...room,
          x: Math.min(x, Math.max(0, safeW - w)),
          y: Math.min(y, Math.max(0, safeD - d)),
          w,
          d,
        });
      }),
    })),
  };
}
