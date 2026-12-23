import type { RoomJSON, RoomType } from "./scene";

export interface DraftRoomBox {
  id: string;
  label: string;
  type: RoomType;
  x: number;
  y: number;
  w: number;
  d: number;
}

export interface PlanParseResult {
  rooms: DraftRoomBox[];
  source: "ai-vision" | "local-fallback";
  note: string;
}

/**
 * Downscales uploaded plan photos client-side to <= 1024px JPEG before sending
 * to free-tier vision APIs or running local contour fallback.
 */
export async function downscalePlanImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxDim = 1024;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("Canvas unavailable"));
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image file"));
    };
    img.src = url;
  });
}

/** Generates a clean synthetic 30×40 demo floor-plan dataURL for instant zero-upload testing. */
export function createSampleScanDataUrl(): string {
  const canvas = document.createElement("canvas");
  canvas.width = 600;
  canvas.height = 800;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.fillStyle = "#fbfaf6";
  ctx.fillRect(0, 0, 600, 800);
  ctx.strokeStyle = "#1e2124";
  ctx.lineWidth = 6;
  ctx.strokeRect(60, 80, 480, 640);
  // Dividers
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(60, 340); ctx.lineTo(540, 340);
  ctx.moveTo(60, 520); ctx.lineTo(540, 520);
  ctx.moveTo(300, 80); ctx.lineTo(300, 340);
  ctx.moveTo(220, 340); ctx.lineTo(220, 520);
  ctx.moveTo(300, 520); ctx.lineTo(300, 720);
  ctx.stroke();
  ctx.fillStyle = "#1e2124";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText("BEDROOM 1", 105, 210);
  ctx.fillText("BEDROOM 2", 345, 210);
  ctx.fillText("BATH", 100, 435);
  ctx.fillText("LIVING HALL", 300, 435);
  ctx.fillText("KITCHEN", 120, 625);
  ctx.fillText("DINING", 370, 625);
  return canvas.toDataURL("image/png");
}

function snapHalf(v: number): number {
  return Math.round(v * 2) / 2;
}

/**
 * Attempts hybrid /api/vision parsing first; if offline or rate-limited, returns an
 * editable starter grid scaled to the user's mandatory plot dimensions so correction stays fast.
 */
export async function parsePlanImage(
  imageDataUrl: string,
  plotW: number,
  plotD: number
): Promise<PlanParseResult> {
  try {
    const res = await fetch("/api/vision", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageDataUrl }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        rooms?: { label?: string; type?: RoomType; nx?: number; ny?: number; nw?: number; nd?: number }[];
        provider?: string;
      };
      if (Array.isArray(data.rooms) && data.rooms.length > 0) {
        const mapped: DraftRoomBox[] = data.rooms.map((r, i) => {
          const w = Math.max(4, snapHalf((r.nw ?? 0.35) * plotW));
          const d = Math.max(4, snapHalf((r.nd ?? 0.3) * plotD));
          const x = Math.max(0, Math.min(plotW - w, snapHalf((r.nx ?? 0.1) * plotW)));
          const yTop = (r.ny ?? 0.1) * plotD;
          const y = Math.max(0, Math.min(plotD - d, snapHalf(plotD - yTop - d)));
          return {
            id: `scan_${i + 1}`,
            label: r.label || `Room ${i + 1}`,
            type: r.type ?? "bedroom",
            x,
            y,
            w,
            d,
          };
        });
        return {
          rooms: mapped,
          source: "ai-vision",
          note: `Extracted approximate labels via ${data.provider ?? "vision LLM"}. Verify every size below before applying.`,
        };
      }
    }
  } catch {
    // Expected in local/static hosting without Cloudflare vision keys
  }

  // Honest deterministic template mapped to calibrated plot size
  const padX = 2;
  const padY = 2;
  const innerW = Math.max(12, plotW - padX * 2);
  const innerD = Math.max(16, plotD - padY * 2);
  const halfW = snapHalf(innerW / 2);
  const row1D = snapHalf(innerD * 0.36);
  const row2D = snapHalf(innerD * 0.28);
  const row3D = snapHalf(innerD - row1D - row2D);

  return {
    rooms: [
      { id: "scan_bed1", label: "Bedroom 1", type: "bedroom", x: padX, y: snapHalf(padY + row3D + row2D), w: halfW, d: row1D },
      { id: "scan_bed2", label: "Bedroom 2", type: "bedroom", x: snapHalf(padX + halfW), y: snapHalf(padY + row3D + row2D), w: snapHalf(innerW - halfW), d: row1D },
      { id: "scan_bath", label: "Bathroom", type: "bathroom", x: padX, y: snapHalf(padY + row3D), w: snapHalf(innerW * 0.32), d: row2D },
      { id: "scan_living", label: "Living Hall", type: "living", x: snapHalf(padX + innerW * 0.32), y: snapHalf(padY + row3D), w: snapHalf(innerW * 0.68), d: row2D },
      { id: "scan_kitchen", label: "Kitchen", type: "kitchen", x: padX, y: padY, w: halfW, d: row3D },
      { id: "scan_dining", label: "Dining", type: "dining", x: snapHalf(padX + halfW), y: padY, w: snapHalf(innerW - halfW), d: row3D },
    ],
    source: "local-fallback",
    note:
      "Vision API unavailable offline — generated an editable starter block-grid scaled to your plot. Please review & adjust every room name and size below (mandatory correction).",
  };
}

/** Converts verified correction boxes into valid SceneJSON rooms with default doors/windows. */
export function draftBoxesToRooms(boxes: DraftRoomBox[]): RoomJSON[] {
  return boxes.map((b) => {
    const doorW = Math.min(3, Math.max(2, b.w - 1));
    const winW = Math.min(3.5, Math.max(2, b.d - 1));
    return {
      id: b.id,
      label: b.label.trim() || "Room",
      type: b.type,
      x: b.x,
      y: b.y,
      w: b.w,
      d: b.d,
      doors:
        b.type === "sitout" || b.type === "balcony" || b.type === "parking" || b.type === "dining"
          ? []
          : [{ wall: "N", pos: Math.max(0.5, snapHalf((b.w - doorW) / 2)), w: doorW }],
      windows:
        b.type === "sitout" || b.type === "balcony" || b.type === "parking"
          ? []
          : [{ wall: "E", pos: Math.max(0.5, snapHalf((b.d - winW) / 2)), w: winW }],
    };
  });
}
