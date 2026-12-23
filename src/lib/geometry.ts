import type { Opening, RoomJSON, RoomType, SceneJSON } from "./scene";

export interface MergedOpening {
  kind: "door" | "window";
  start: number;
  end: number;
  sillFt: number;
  heightFt: number;
}

export interface WallSegment3D {
  id: string;
  axis: "x" | "z";
  /** Constant coordinate in scene feet (y for horizontal E-W walls, x for vertical N-S walls). */
  coord: number;
  /** Start coordinate along the wall axis in scene feet. */
  start: number;
  /** End coordinate along the wall axis in scene feet. */
  end: number;
  thicknessFt: number;
  isExterior: boolean;
  openings: MergedOpening[];
}

export interface FootprintBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  depth: number;
  cx: number;
  cy: number;
}

const OPEN_ROOM_TYPES = new Set<RoomType>(["sitout", "balcony", "parking"]);

export function isOpenRoomType(type: RoomType): boolean {
  return OPEN_ROOM_TYPES.has(type);
}

interface RawEdge {
  axis: "x" | "z";
  coord: number;
  start: number;
  end: number;
  roomId: string;
  openings: MergedOpening[];
}

function snap(v: number): number {
  return Math.round(v * 100) / 100;
}

function toMergedOpening(op: Opening, kind: "door" | "window", origin: number): MergedOpening {
  const sillFt = op.sillFt ?? (kind === "door" ? 0 : 3);
  const heightFt = op.h ?? (kind === "door" ? 7 : 4);
  return {
    kind,
    start: snap(origin + op.pos),
    end: snap(origin + op.pos + op.w),
    sillFt,
    heightFt,
  };
}

function roomToEdges(room: RoomJSON): RawEdge[] {
  const x0 = snap(room.x);
  const x1 = snap(room.x + room.w);
  const y0 = snap(room.y);
  const y1 = snap(room.y + room.d);

  const filterOps = (side: "N" | "S" | "E" | "W", origin: number): MergedOpening[] => {
    const doors = room.doors
      .filter((d) => d.wall === side)
      .map((d) => toMergedOpening(d, "door", origin));
    const windows = room.windows
      .filter((w) => w.wall === side)
      .map((w) => toMergedOpening(w, "window", origin));
    return [...doors, ...windows];
  };

  return [
    { axis: "x", coord: y0, start: x0, end: x1, roomId: room.id, openings: filterOps("S", x0) },
    { axis: "x", coord: y1, start: x0, end: x1, roomId: room.id, openings: filterOps("N", x0) },
    { axis: "z", coord: x0, start: y0, end: y1, roomId: room.id, openings: filterOps("W", y0) },
    { axis: "z", coord: x1, start: y0, end: y1, roomId: room.id, openings: filterOps("E", y0) },
  ];
}

function dedupeOpenings(openings: MergedOpening[]): MergedOpening[] {
  const sorted = [...openings].sort((a, b) => a.start - b.start);
  const out: MergedOpening[] = [];
  for (const op of sorted) {
    const prev = out[out.length - 1];
    if (prev && Math.abs(prev.start - op.start) < 0.25 && Math.abs(prev.end - op.end) < 0.25) {
      continue;
    }
    if (prev && op.start < prev.end - 0.1) {
      prev.end = Math.max(prev.end, op.end);
      continue;
    }
    out.push({ ...op });
  }
  return out;
}

/** Computes exact bounding box for rooms on a given floor index (or only enclosed rooms). */
export function getFootprintBounds(
  scene: SceneJSON,
  enclosedOnly = false,
  floorIndex = 0
): FootprintBounds {
  const rooms = (scene.floors[floorIndex]?.rooms ?? []).filter((r) =>
    enclosedOnly ? !isOpenRoomType(r.type) : true
  );
  if (rooms.length === 0) {
    return {
      minX: 2,
      maxX: scene.plot.w - 2,
      minY: 2,
      maxY: scene.plot.d - 2,
      width: Math.max(4, scene.plot.w - 4),
      depth: Math.max(4, scene.plot.d - 4),
      cx: scene.plot.w / 2,
      cy: scene.plot.d / 2,
    };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const r of rooms) {
    minX = Math.min(minX, r.x);
    maxX = Math.max(maxX, r.x + r.w);
    minY = Math.min(minY, r.y);
    maxY = Math.max(maxY, r.y + r.d);
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    depth: maxY - minY,
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2,
  };
}

/**
 * Builds deduplicated exterior/interior wall segments with merged door & window cutouts
 * for the requested floor index.
 */
export function buildWallSegments(scene: SceneJSON, floorIndex = 0): WallSegment3D[] {
  const floor = scene.floors[floorIndex];
  if (!floor) return [];

  const enclosedRooms = floor.rooms.filter((r) => !isOpenRoomType(r.type));
  const rawEdges = enclosedRooms.flatMap(roomToEdges);

  const groups = new Map<string, RawEdge[]>();
  for (const e of rawEdges) {
    const key = `${e.axis}:${e.coord}`;
    const list = groups.get(key) ?? [];
    list.push(e);
    groups.set(key, list);
  }

  const segments: WallSegment3D[] = [];
  let idx = 0;

  for (const [key, edges] of groups.entries()) {
    const [axis, coordStr] = key.split(":") as ["x" | "z", string];
    const coord = Number(coordStr);

    const breaksSet = new Set<number>();
    for (const e of edges) {
      breaksSet.add(e.start);
      breaksSet.add(e.end);
    }
    const breaks = [...breaksSet].sort((a, b) => a - b);

    for (let i = 0; i < breaks.length - 1; i++) {
      const s = breaks[i];
      const t = breaks[i + 1];
      if (t - s < 0.05) continue;

      const covering = edges.filter((e) => e.start <= s + 0.01 && e.end >= t - 0.01);
      if (covering.length === 0) continue;

      const uniqueRooms = new Set(covering.map((e) => e.roomId));
      const isExterior = uniqueRooms.size === 1;

      const localOps = dedupeOpenings(
        covering
          .flatMap((e) => e.openings)
          .filter((op) => op.end > s + 0.05 && op.start < t - 0.05)
          .map((op) => ({
            ...op,
            start: Math.max(op.start, s + 0.15),
            end: Math.min(op.end, t - 0.15),
          }))
          .filter((op) => op.end - op.start > 0.2)
      );

      segments.push({
        id: `f${floorIndex}-wall-${idx++}`,
        axis,
        coord,
        start: s,
        end: t,
        thicknessFt: isExterior ? 0.72 : 0.44,
        isExterior,
        openings: localOps,
      });
    }
  }

  return segments;
}

/**
 * Dynamically extracts conceptual RCC column grid points from room corners
 * on a given floor index (deduplicated within 1.2 ft).
 */
export function buildColumnGrid(
  scene: SceneJSON,
  floorIndex = 0
): { x: number; y: number }[] {
  const floor = scene.floors[floorIndex];
  if (!floor) return [];

  const candidates: { x: number; y: number }[] = [];
  for (const room of floor.rooms) {
    candidates.push(
      { x: room.x, y: room.y },
      { x: room.x + room.w, y: room.y },
      { x: room.x, y: room.y + room.d },
      { x: room.x + room.w, y: room.y + room.d }
    );
  }

  const deduped: { x: number; y: number }[] = [];
  for (const pt of candidates) {
    if (pt.x < 0 || pt.x > scene.plot.w || pt.y < 0 || pt.y > scene.plot.d) continue;
    const tooClose = deduped.some(
      (existing) => Math.hypot(existing.x - pt.x, existing.y - pt.y) < 1.2
    );
    if (!tooClose) deduped.push(pt);
  }

  return deduped;
}
