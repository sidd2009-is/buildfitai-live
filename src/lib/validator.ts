import type { SceneJSON } from "./scene";
import { isOpenRoomType } from "./geometry";

export interface ValidationIssue {
  level: "error" | "warning";
  floorIndex?: number;
  roomId?: string;
  message: string;
}

export function validateScene(scene: SceneJSON): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { w: plotW, d: plotD, facing } = scene.plot;

  for (let floorIdx = 0; floorIdx < scene.floors.length; floorIdx++) {
    const floor = scene.floors[floorIdx];
    const floorTag = scene.floors.length > 1 ? `F${floor.level}: ` : "";
    const rooms = floor.rooms;
    let minFrontSetback = Infinity;

    for (const room of rooms) {
      if (room.x < 0 || room.y < 0 || room.x + room.w > plotW || room.y + room.d > plotD) {
        issues.push({
          level: "error",
          floorIndex: floorIdx,
          roomId: room.id,
          message: `${floorTag}${room.label} extends outside the ${plotW}×${plotD} ft plot.`,
        });
      }

      const frontGap =
        facing === "E"
          ? plotW - (room.x + room.w)
          : facing === "W"
            ? room.x
            : facing === "N"
              ? plotD - (room.y + room.d)
              : room.y;
      minFrontSetback = Math.min(minFrontSetback, frontGap);

      if (room.type === "bedroom" && (room.w < 9 || room.d < 9)) {
        issues.push({
          level: "warning",
          floorIndex: floorIdx,
          roomId: room.id,
          message: `${floorTag}${room.label} is smaller than recommended 9×9 ft minimum.`,
        });
      }

      if (room.type === "kitchen" && room.w * room.d < 50) {
        issues.push({
          level: "warning",
          floorIndex: floorIdx,
          roomId: room.id,
          message: `${floorTag}${room.label} area is below typical 50 sq ft minimum.`,
        });
      }

      if (
        !isOpenRoomType(room.type) &&
        room.type !== "dining" &&
        room.doors.length === 0
      ) {
        issues.push({
          level: "warning",
          floorIndex: floorIdx,
          roomId: room.id,
          message: `${floorTag}${room.label} has no door opening defined.`,
        });
      }

      if (
        (room.type === "bedroom" || room.type === "kitchen" || room.type === "bathroom") &&
        room.windows.length === 0
      ) {
        issues.push({
          level: "warning",
          floorIndex: floorIdx,
          roomId: room.id,
          message: `${floorTag}${room.label} has no window/ventilator opening.`,
        });
      }

      // Verify openings stay within their parent wall span
      for (const op of [...room.doors, ...room.windows]) {
        const wallLen = op.wall === "N" || op.wall === "S" ? room.w : room.d;
        if (op.pos < 0 || op.pos + op.w > wallLen + 0.01) {
          issues.push({
            level: "error",
            roomId: room.id,
            message: `${room.label} has an opening extending past its ${op.wall} wall.`,
          });
        }
      }
    }

    if (rooms.length > 0 && minFrontSetback < 2) {
      issues.push({
        level: "warning",
        message: `Front (${facing}) setback is only ${Math.max(0, minFrontSetback).toFixed(1)} ft — check local bylaws.`,
      });
    }

    // Check pairwise overlaps on the same floor
    for (let i = 0; i < rooms.length; i++) {
      for (let j = i + 1; j < rooms.length; j++) {
        const a = rooms[i];
        const b = rooms[j];
        const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const overlapY = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y);
        if (overlapX > 0.01 && overlapY > 0.01) {
          issues.push({
            level: "error",
            roomId: a.id,
            message: `${a.label} overlaps with ${b.label} by ${overlapX.toFixed(1)}×${overlapY.toFixed(1)} ft.`,
          });
        }
      }
    }
  }

  return issues;
}
