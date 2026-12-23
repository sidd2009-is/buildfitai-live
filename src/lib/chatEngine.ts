import {
  getBuiltUpAreaSqft,
  type CostTier,
  type Facing,
  type RoomJSON,
  type RoomType,
  type SceneJSON,
  type WallSide,
} from "./scene";
import { COST_TIERS, calculateCostEstimate, formatLakhs } from "./cost";
import { clampRoomOpenings, cloneScene, scaleSceneToPlot } from "./presets";

export interface ChatPatchResponse {
  reply: string;
  source: "offline-rules" | "ai-proxy" | "cache";
  provider?: string;
  nextScene?: SceneJSON;
  /** Explicit human-readable before -> after mutations applied to the plan. */
  changes?: string[];
  /** When true, UI captures a fresh client-side 3D canvas snapshot into the chat bubble. */
  wantSnapshot?: boolean;
  uiAction?: {
    nightMode?: boolean;
    stageProgress?: number;
    openTab?: "room" | "plot" | "checks" | "chat";
    focusRoomId?: string;
  };
}

/**
 * Defense-in-depth sanitizer ensuring raw JSON, code fences, or internal scene payloads
 * NEVER render inside a user-facing chat bubble.
 */
export function sanitizeChatReply(raw: string): string {
  if (!raw || typeof raw !== "string") {
    return "Done — aapka plan update ho gaya hai.";
  }

  let cleaned = raw;
  // Remove fenced code blocks (```json ... ``` or ``` ... ```)
  cleaned = cleaned.replace(/```[\s\S]*?```/g, " ");
  // Remove inline JSON objects / arrays containing braces or quoted keys
  cleaned = cleaned.replace(/\{[\s\S]*?\}/g, " ");
  cleaned = cleaned.replace(/\[[\s\S]*?\]/g, " ");
  // Strip any leftover backticks, braces, or leaked internal JSON key tokens
  cleaned = cleaned.replace(/[`{}]/g, " ");
  cleaned = cleaned.replace(/"(?:scene|patch|floors|rooms|version|estimate|frontColour)"\s*:/gi, " ");
  cleaned = cleaned.replace(/\s{2,}/g, " ").trim();

  // Secondary safety: if anything still smells like raw serialized JSON, replace with friendly text
  if (
    !cleaned ||
    cleaned.length < 3 ||
    /"scene"|"patch"|"version"\s*:/i.test(cleaned)
  ) {
    return 'Plan updated. Try: "kitchen bada karo 2 feet", "bedroom 12x10 karo", "ghar dikhao", or "Jaipur sand colour".';
  }
  return cleaned;
}

const intentCache = new Map<string, ChatPatchResponse>();

function matchesAny(text: string, words: string[]): boolean {
  return words.some((w) => text.includes(w));
}

function snapHalf(v: number): number {
  return Math.round(v * 2) / 2;
}

function parseWallSide(text: string): WallSide | null {
  if (matchesAny(text, ["east", "purab", "poorab"])) return "E";
  if (matchesAny(text, ["west", "paschim"])) return "W";
  if (matchesAny(text, ["north", "uttar"])) return "N";
  if (matchesAny(text, ["south", "dakshin"])) return "S";
  return null;
}

function findNonOverlappingSpot(
  rooms: RoomJSON[],
  plotW: number,
  plotD: number,
  w: number,
  d: number
): { x: number; y: number; clean: boolean } {
  for (let y = 1; y <= plotD - d - 0.5; y += 1) {
    for (let x = 1; x <= plotW - w - 0.5; x += 1) {
      const collides = rooms.some((r) => {
        const ox = Math.min(x + w, r.x + r.w) - Math.max(x, r.x);
        const oy = Math.min(y + d, r.y + r.d) - Math.max(y, r.y);
        return ox > 0.05 && oy > 0.05;
      });
      if (!collides) return { x: snapHalf(x), y: snapHalf(y), clean: true };
    }
  }
  return { x: Math.max(0, Math.min(plotW - w, 2)), y: Math.max(0, Math.min(plotD - d, 2)), clean: false };
}

function findRoomByKeyword(rooms: RoomJSON[], text: string): RoomJSON | undefined {
  const aliases: { keys: string[]; match: (r: RoomJSON) => boolean }[] = [
    { keys: ["pooja", "puja", "mandir"], match: (r) => r.type === "pooja" || r.label.toLowerCase().includes("pooja") },
    { keys: ["study", "office"], match: (r) => r.label.toLowerCase().includes("study") || r.label.toLowerCase().includes("office") },
    { keys: ["master", "bada bedroom", "main bed"], match: (r) => r.id.includes("master") || r.label.toLowerCase().includes("master") },
    { keys: ["guest", "kids", "bedroom 2", "doosra room", "second bed"], match: (r) => r.id.includes("2") || r.label.toLowerCase().includes("guest") || r.label.toLowerCase().includes("kids") },
    { keys: ["bedroom 3", "third bed"], match: (r) => r.id.includes("3") },
    { keys: ["bedroom", "bed room", "kamra"], match: (r) => r.type === "bedroom" },
    { keys: ["kitchen", "rasoi", "cook"], match: (r) => r.type === "kitchen" },
    { keys: ["living", "hall", "drawing", "lounge", "baithak"], match: (r) => r.type === "living" },
    { keys: ["dining", "khana"], match: (r) => r.type === "dining" },
    { keys: ["common bath", "attached bath"], match: (r) => r.type === "bathroom" && (r.label.toLowerCase().includes("common") || text.includes("common")) || (r.type === "bathroom" && r.label.toLowerCase().includes("attached") && text.includes("attached")) },
    { keys: ["bath", "toilet", "washroom", "bathroom"], match: (r) => r.type === "bathroom" },
    { keys: ["balcony", "terrace"], match: (r) => r.type === "balcony" },
    { keys: ["porch", "sitout", "sit-out", "verandah"], match: (r) => r.type === "sitout" },
    { keys: ["parking", "garage", "car"], match: (r) => r.type === "parking" },
    { keys: ["stair", "seedhi"], match: (r) => r.type === "stair" },
  ];

  for (const a of aliases) {
    if (matchesAny(text, a.keys)) {
      const hit = rooms.find(a.match);
      if (hit) return hit;
    }
  }
  // Exact label match fallback
  return rooms.find((r) => text.includes(r.label.toLowerCase()));
}

/**
 * Real deterministic Hinglish + English plan mutation engine (FREE, offline).
 * Mutates actual SceneJSON geometry (plot, rooms, sizes, doors/windows, floors, colours).
 */
export function runOfflineCommand(
  rawInput: string,
  scene: SceneJSON,
  floorIndex = 0
): ChatPatchResponse | null {
  const text = rawInput.trim().toLowerCase();
  if (!text) return null;

  const next = cloneScene(scene);
  const fIdx = Math.min(floorIndex, next.floors.length - 1);
  const floor = next.floors[fIdx];
  const rooms = floor.rooms;

  // 0. Explicit 3D preview snapshot ("ghar dikhao", "show my house", "3d dikhao")
  if (
    matchesAny(text, [
      "ghar dikhao",
      "show my house",
      "show house",
      "show 3d",
      "3d dikhao",
      "house preview",
      "photo dikhao",
      "render dikhao",
      "kaisa dikh raha",
    ])
  ) {
    return {
      reply: `Ye raha aapke ${scene.plot.w}×${scene.plot.d} ft (${scene.floors.length} floor) ghar ka latest 3D view.`,
      source: "offline-rules",
      wantSnapshot: true,
    };
  }

  // 1. Plot resize ("plot 30x50 karo", "plot size 25 x 40")
  if (matchesAny(text, ["plot", "zameen", "site"])) {
    const pDim = text.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/);
    if (pDim) {
      const nw = Number(pDim[1]);
      const nd = Number(pDim[2]);
      const prevW = scene.plot.w;
      const prevD = scene.plot.d;
      const scaled = scaleSceneToPlot(next, nw, nd);
      return {
        reply: `Plot resized to ${scaled.plot.w}×${scaled.plot.d} ft and rooms scaled proportionally to fit.`,
        source: "offline-rules",
        nextScene: scaled,
        changes: [`Plot: ${prevW}×${prevD} → ${scaled.plot.w}×${scaled.plot.d} ft`, `Rescaled ${rooms.length} room(s) on F${fIdx}`],
      };
    }
  }

  // 2. Main door / room door / window placement ("main door east side lagao", "kitchen window south wall")
  if (matchesAny(text, ["door", "darwaza", "gate", "window", "khidki"])) {
    const side = parseWallSide(text);
    const isWindow = matchesAny(text, ["window", "khidki"]);
    if (side) {
      const isMainDoor = !isWindow && matchesAny(text, ["main", "entry", "front", "mukhya"]);
      const target = isMainDoor
        ? rooms.find((r) => r.type === "living") ?? rooms[0]
        : findRoomByKeyword(rooms, text) ?? rooms.find((r) => r.type === "living") ?? rooms[0];

      if (target) {
        const wallLen = side === "N" || side === "S" ? target.w : target.d;
        const w = isWindow ? Math.min(4, Math.max(2, wallLen - 1)) : isMainDoor ? Math.min(3.5, Math.max(2.5, wallLen - 1)) : Math.min(3, Math.max(2, wallLen - 1));
        const pos = Math.max(0.5, snapHalf((wallLen - w) / 2));
        const listKey = isWindow ? "windows" : "doors";
        const idx = rooms.findIndex((r) => r.id === target.id);

        if (isMainDoor && target.doors.length > 0) {
          // Move main exterior door to requested side
          const prevWall = target.doors[0].wall;
          target.doors[0] = { wall: side, pos, w };
          rooms[idx] = clampRoomOpenings(target);
          return {
            reply: `Moved ${target.label} main door to the ${side} wall (${w} ft wide).`,
            source: "offline-rules",
            nextScene: next,
            changes: [`${target.label} main door: ${prevWall} wall → ${side} wall (${w}' wide @ ${pos}')`],
            uiAction: { focusRoomId: target.id },
          };
        }

        target[listKey].push({ wall: side, pos, w });
        rooms[idx] = clampRoomOpenings(target);
        return {
          reply: `Added ${isWindow ? "window" : "door"} on ${target.label} (${side} wall, ${w} ft wide).`,
          source: "offline-rules",
          nextScene: next,
          changes: [`Added ${isWindow ? "window" : "door"} on ${target.label}: ${side} wall, ${w}' wide`],
          uiAction: { focusRoomId: target.id },
        };
      }
    }
  }

  // 3. Delete / remove room ("pooja room hatao", "delete bathroom", "study remove karo")
  if (matchesAny(text, ["hatao", "hata", "delete", "remove", "nikal", "drop"])) {
    const target = findRoomByKeyword(rooms, text);
    if (target) {
      if (rooms.length <= 1) {
        return { reply: "Cannot delete the last remaining room on this floor.", source: "offline-rules" };
      }
      floor.rooms = rooms.filter((r) => r.id !== target.id);
      return {
        reply: `Removed "${target.label}" (${target.w}×${target.d} ft) from F${floor.level}.`,
        source: "offline-rules",
        nextScene: next,
        changes: [`Removed ${target.label} (${target.w}×${target.d} ft, ${Math.round(target.w * target.d)} sq ft)`],
      };
    }
  }

  // 4. Add a new room ("ek bathroom add karo", "pooja room add karo", "study room banao", "add bedroom")
  if (matchesAny(text, ["add", "banao", "jodo", "chahiye", "create", "new"]) && !matchesAny(text, ["floor", "storey", "story", "manzil"])) {
    const addSpecs: { keys: string[]; type: RoomType; label: string; w: number; d: number }[] = [
      { keys: ["pooja", "puja", "mandir"], type: "pooja", label: "Pooja Room", w: 5, d: 5 },
      { keys: ["bathroom", "bath", "toilet", "washroom"], type: "bathroom", label: "Bathroom", w: 6, d: 6 },
      { keys: ["bedroom", "bed room", "kamra"], type: "bedroom", label: "Bedroom", w: 10, d: 10 },
      { keys: ["study", "office"], type: "bedroom", label: "Study Room", w: 8, d: 8 },
      { keys: ["kitchen", "rasoi"], type: "kitchen", label: "Kitchen", w: 8, d: 10 },
      { keys: ["balcony", "terrace"], type: "balcony", label: "Balcony", w: 10, d: 5 },
      { keys: ["parking", "garage"], type: "parking", label: "Parking", w: 10, d: 12 },
      { keys: ["sitout", "porch", "verandah"], type: "sitout", label: "Sit-out", w: 8, d: 6 },
      { keys: ["dining"], type: "dining", label: "Dining", w: 10, d: 8 },
    ];

    for (const spec of addSpecs) {
      if (matchesAny(text, spec.keys)) {
        const dimMatch = text.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/);
        const w = dimMatch ? Math.max(4, Math.min(next.plot.w, Number(dimMatch[1]))) : spec.w;
        const d = dimMatch ? Math.max(4, Math.min(next.plot.d, Number(dimMatch[2]))) : spec.d;
        const spot = findNonOverlappingSpot(rooms, next.plot.w, next.plot.d, w, d);
        const newRoom: RoomJSON = {
          id: `${spec.type}_${Date.now().toString().slice(-4)}_${rooms.length}`,
          label: spec.label,
          type: spec.type,
          x: spot.x,
          y: spot.y,
          w,
          d,
          doors: spec.type === "balcony" || spec.type === "sitout" || spec.type === "parking" || spec.type === "dining"
            ? []
            : [{ wall: "N", pos: Math.max(0.5, snapHalf((w - 2.5) / 2)), w: Math.min(3, w - 1) }],
          windows: spec.type === "balcony" || spec.type === "sitout" || spec.type === "parking"
            ? []
            : [{ wall: "E", pos: Math.max(0.5, snapHalf((d - 2.5) / 2)), w: Math.min(3, d - 1) }],
        };
        rooms.push(newRoom);
        return {
          reply: spot.clean
            ? `Added ${spec.label} (${w}×${d} ft) at (${spot.x}, ${spot.y}) with no overlap.`
            : `Added ${spec.label} (${w}×${d} ft) — plot is tight, please drag it to clear overlaps.`,
          source: "offline-rules",
          nextScene: next,
          changes: [`Added ${spec.label}: ${w}×${d} ft at (${spot.x}', ${spot.y}') on F${floor.level}`],
          uiAction: { focusRoomId: newRoom.id },
        };
      }
    }
  }

  // 5. Exterior paint colour commands
  if (matchesAny(text, ["sandstone", "jaipur", "sand", "beige", "peela", "yellow"])) {
    next.style.frontColour = "sandstone";
    return {
      reply: "Exterior colour set to Jaipur Sand (warm sandstone + teakwood reveal).",
      source: "offline-rules",
      nextScene: next,
      changes: [`Exterior colour: ${scene.style.frontColour} → sandstone`],
      uiAction: { stageProgress: 6.5 },
    };
  }
  if (matchesAny(text, ["sage", "green", "hara", "courtyard"])) {
    next.style.frontColour = "sage";
    return {
      reply: "Exterior colour changed to Courtyard Sage (muted mineral green).",
      source: "offline-rules",
      nextScene: next,
      changes: [`Exterior colour: ${scene.style.frontColour} → sage`],
      uiAction: { stageProgress: 6.5 },
    };
  }
  if (matchesAny(text, ["chalk", "white", "safed", "slate", "grey", "gray"])) {
    next.style.frontColour = "chalk";
    return {
      reply: "Exterior colour switched to Modern Chalk (crisp white + slate band).",
      source: "offline-rules",
      nextScene: next,
      changes: [`Exterior colour: ${scene.style.frontColour} → chalk`],
      uiAction: { stageProgress: 6.5 },
    };
  }
  if (matchesAny(text, ["cream", "ivory", "terracotta", "laal", "red", "original"])) {
    next.style.frontColour = "cream";
    return {
      reply: "Exterior colour set to Warm Cream with terracotta reveal.",
      source: "offline-rules",
      nextScene: next,
      changes: [`Exterior colour: ${scene.style.frontColour} → cream`],
      uiAction: { stageProgress: 6.5 },
    };
  }

  // 6. Day / Night lighting
  if (matchesAny(text, ["night", "dusk", "raat", "shaam", "evening", "light on", "lights on"])) {
    return { reply: "Switched 3D preview to Dusk lighting with glowing windows.", source: "offline-rules", uiAction: { nightMode: true, stageProgress: 7.4 } };
  }
  if (matchesAny(text, ["day", "morning", "din", "subah", "sunlight", "dhoop"])) {
    return { reply: "Switched 3D preview back to Daylight.", source: "offline-rules", uiAction: { nightMode: false } };
  }

  // 7. View stage commands
  if (matchesAny(text, ["inside", "andar", "interior", "sofa", "furniture", "living view"])) {
    return { reply: "Showing furnished living room cutaway view.", source: "offline-rules", uiAction: { stageProgress: 8 } };
  }
  if (matchesAny(text, ["column", "pillar", "structure", "rcc"])) {
    return { reply: "Showing RCC column & frame stage.", source: "offline-rules", uiAction: { stageProgress: 3 } };
  }
  if (matchesAny(text, ["brick", "wall", "deewar", "masonry"])) {
    return { reply: "Showing brickwork walls stage with real door/window cutouts.", source: "offline-rules", uiAction: { stageProgress: 4 } };
  }
  if (matchesAny(text, ["blueprint", "naksha", "2d line", "plan line"])) {
    return { reply: "Showing blueprint layout stage on the plot.", source: "offline-rules", uiAction: { stageProgress: 1 } };
  }

  // 8. Cost / Budget query
  if (matchesAny(text, ["cost", "kharcha", "budget", "price", "rate", "kitna", "estimate", "lakhs", "paisa"])) {
    const area = getBuiltUpAreaSqft(scene);
    const est = calculateCostEstimate(area, scene.estimate.ratePerSqft);
    return {
      reply: `Estimated range for ${area.toLocaleString("en-IN")} sq ft (${scene.estimate.tier}, ₹${scene.estimate.ratePerSqft}/sq ft): ${formatLakhs(est.lowInr)} – ${formatLakhs(est.highInr)}. Open BOQ / PDF for itemised geometry-based breakdown.`,
      source: "offline-rules",
      uiAction: { openTab: "plot" },
    };
  }

  // 9. Finish tier changes
  const tierMap: { keys: string[]; tier: CostTier }[] = [
    { keys: ["basic", "sasta", "economy", "budget tier"], tier: "basic" },
    { keys: ["premium", "luxury", "mehnga", "best finish"], tier: "premium" },
    { keys: ["standard", "medium", "normal"], tier: "standard" },
  ];
  for (const t of tierMap) {
    if (matchesAny(text, t.keys)) {
      next.estimate = { tier: t.tier, ratePerSqft: COST_TIERS[t.tier].ratePerSqft };
      const est = calculateCostEstimate(getBuiltUpAreaSqft(next), next.estimate.ratePerSqft);
      return {
        reply: `Finish tier set to ${COST_TIERS[t.tier].label} (₹${COST_TIERS[t.tier].ratePerSqft}/sq ft). Indicative range: ${formatLakhs(est.lowInr)}–${formatLakhs(est.highInr)}.`,
        source: "offline-rules",
        nextScene: next,
        changes: [`Tier: ${scene.estimate.tier} → ${t.tier} (₹${COST_TIERS[t.tier].ratePerSqft}/sf)`],
      };
    }
  }

  // 10. Plot facing change
  const facingMatch = text.match(/\b(east|west|north|south|purab|paschim|uttar|dakshin)\b/);
  if (facingMatch && matchesAny(text, ["facing", "face", "mukhi", "road", "side"])) {
    const word = facingMatch[1];
    const map: Record<string, Facing> = {
      east: "E", purab: "E",
      west: "W", paschim: "W",
      north: "N", uttar: "N",
      south: "S", dakshin: "S",
    };
    const nextFacing = map[word] ?? "E";
    next.plot.facing = nextFacing;
    return {
      reply: `Plot road facing updated to ${nextFacing}-facing. Road, gate, and camera re-oriented.`,
      source: "offline-rules",
      nextScene: next,
      changes: [`Plot facing: ${scene.plot.facing} → ${nextFacing}`],
    };
  }

  // 11. Add a floor ("ek aur floor add karo", "duplex banao", "g+1")
  if (
    matchesAny(text, ["duplex", "g+1", "g+2", "2 floor", "3 floor", "manzil"]) ||
    (matchesAny(text, ["floor", "storey", "story"]) &&
      matchesAny(text, ["add", "new", "first", "second", "ek", "aur", "banao", "upar", "naya", "extra"]))
  ) {
    if (next.floors.length >= 3) {
      return { reply: "Demo supports up to 3 floors (G+2). Delete or edit existing floors in Studio.", source: "offline-rules" };
    }
    const baseFloor = next.floors[next.floors.length - 1];
    const newLevel = next.floors.length;
    const label = newLevel === 1 ? "First Floor" : "Second Floor";
    const clonedRooms = baseFloor.rooms.map((r) => ({
      ...r,
      id: `f${newLevel}_${r.id.replace(/^f\d+_/, "")}`,
      type: r.type === "kitchen" && newLevel >= 1 ? ("bedroom" as const) : r.type === "sitout" ? ("balcony" as const) : r.type,
      label: r.type === "kitchen" && newLevel >= 1 ? "Study / Bed" : r.type === "sitout" ? "Balcony" : r.label,
    }));
    next.floors.push({ level: newLevel, label, heightFt: 10, rooms: clonedRooms });
    return {
      reply: `Added ${label} (${next.floors.length} floors total).`,
      source: "offline-rules",
      nextScene: next,
      changes: [`Added ${label} (${clonedRooms.length} rooms, 10 ft height)`],
      uiAction: { stageProgress: 6.8 },
    };
  }

  // 12. Resize room with exact W×D OR numeric delta ("kitchen bada karo 2 feet", "bedroom 12x10 karo")
  const targetRoom = findRoomByKeyword(rooms, text);
  if (targetRoom) {
    const prevW = targetRoom.w;
    const prevD = targetRoom.d;
    const idx = rooms.findIndex((r) => r.id === targetRoom.id);

    const dimMatch = text.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)/);
    if (dimMatch) {
      const nw = Math.max(4, Math.min(next.plot.w, Number(dimMatch[1])));
      const nd = Math.max(4, Math.min(next.plot.d, Number(dimMatch[2])));
      targetRoom.w = nw;
      targetRoom.d = nd;
      targetRoom.x = Math.min(targetRoom.x, Math.max(0, next.plot.w - nw));
      targetRoom.y = Math.min(targetRoom.y, Math.max(0, next.plot.d - nd));
      rooms[idx] = clampRoomOpenings(targetRoom);
      return {
        reply: `Resized ${targetRoom.label} to ${nw}×${nd} ft (${Math.round(nw * nd)} sq ft).`,
        source: "offline-rules",
        nextScene: next,
        changes: [`${targetRoom.label}: ${prevW}×${prevD} → ${nw}×${nd} ft`],
        uiAction: { focusRoomId: targetRoom.id },
      };
    }

    // Parse optional numeric feet delta (e.g., "2 feet", "1.5 ft", "by 3")
    const deltaMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')/) ?? text.match(/(?:by|se)\s*(\d+(?:\.\d+)?)/);
    const delta = deltaMatch ? Math.max(0.5, Math.min(10, Number(deltaMatch[1]))) : 1;

    if (matchesAny(text, ["bada", "bigger", "larger", "expand", "increase", "badhao", "wide"])) {
      const nw = Math.min(next.plot.w - targetRoom.x, snapHalf(targetRoom.w + delta));
      const nd = Math.min(next.plot.d - targetRoom.y, snapHalf(targetRoom.d + delta));
      targetRoom.w = nw;
      targetRoom.d = nd;
      rooms[idx] = clampRoomOpenings(targetRoom);
      return {
        reply: `Expanded ${targetRoom.label} by ${delta} ft → ${nw}×${nd} ft. Check Validator if adjacent rooms overlap.`,
        source: "offline-rules",
        nextScene: next,
        changes: [`${targetRoom.label}: ${prevW}×${prevD} → ${nw}×${nd} ft (+${delta} ft)`],
        uiAction: { focusRoomId: targetRoom.id },
      };
    }

    if (matchesAny(text, ["chota", "smaller", "shrink", "reduce", "kam", "compact"])) {
      const nw = Math.max(4, snapHalf(targetRoom.w - delta));
      const nd = Math.max(4, snapHalf(targetRoom.d - delta));
      targetRoom.w = nw;
      targetRoom.d = nd;
      rooms[idx] = clampRoomOpenings(targetRoom);
      return {
        reply: `Shrank ${targetRoom.label} by ${delta} ft → ${nw}×${nd} ft.`,
        source: "offline-rules",
        nextScene: next,
        changes: [`${targetRoom.label}: ${prevW}×${prevD} → ${nw}×${nd} ft (−${delta} ft)`],
        uiAction: { focusRoomId: targetRoom.id },
      };
    }

    return {
      reply: `${targetRoom.label} is ${targetRoom.w}×${targetRoom.d} ft (${Math.round(targetRoom.w * targetRoom.d)} sq ft), ${targetRoom.doors.length} door(s), ${targetRoom.windows.length} window(s).`,
      source: "offline-rules",
      uiAction: { focusRoomId: targetRoom.id },
    };
  }

  // 13. Area summary
  if (matchesAny(text, ["area", "sqft", "sq ft", "total", "size", "how big", "kitne floor"])) {
    const area = getBuiltUpAreaSqft(scene);
    return {
      reply: `${scene.plot.w}×${scene.plot.d} ft ${scene.plot.facing}-facing plot · ${scene.floors.length} floor(s) · ${area.toLocaleString("en-IN")} sq ft total built-up area.`,
      source: "offline-rules",
    };
  }

  return null;
}

export async function processChatCommand(
  message: string,
  scene: SceneJSON,
  floorIndex = 0
): Promise<ChatPatchResponse> {
  const key = `${message.trim().toLowerCase()}::F${floorIndex}::${scene.plot.w}x${scene.plot.d}::${scene.floors.length}::${scene.floors[floorIndex]?.rooms.length ?? 0}::${scene.style.frontColour}`;
  const cached = intentCache.get(key);
  if (cached) {
    return {
      ...cached,
      reply: sanitizeChatReply(cached.reply),
      source: "cache",
    };
  }

  const offlineHit = runOfflineCommand(message, scene, floorIndex);
  if (offlineHit) {
    const visuallyChanged = Boolean(
      offlineHit.wantSnapshot ||
        offlineHit.nextScene ||
        offlineHit.uiAction?.nightMode !== undefined ||
        offlineHit.uiAction?.stageProgress !== undefined
    );
    const cleaned: ChatPatchResponse = {
      ...offlineHit,
      reply: sanitizeChatReply(offlineHit.reply),
      wantSnapshot: visuallyChanged,
    };
    intentCache.set(key, cleaned);
    return cleaned;
  }

  // Avoid noisy 404 calls on static GitHub Pages where serverless /api/chat is absent
  const isStaticPages =
    typeof window !== "undefined" && window.location.hostname.endsWith(".github.io");

  if (!isStaticPages) {
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, scene }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          reply?: string;
          provider?: string;
          patch?: Partial<SceneJSON>;
        };
        if (data.reply) {
          const safePatch =
            data.patch && typeof data.patch === "object" && !Array.isArray(data.patch)
              ? data.patch
              : undefined;
          const nextScene = safePatch ? ({ ...scene, ...safePatch } as SceneJSON) : undefined;
          const result: ChatPatchResponse = {
            reply: sanitizeChatReply(data.reply),
            source: "ai-proxy",
            provider: data.provider,
            nextScene,
            wantSnapshot: Boolean(nextScene),
          };
          intentCache.set(key, result);
          return result;
        }
      }
    } catch {
      // Static preview fallback
    }
  }

  return {
    reply: sanitizeChatReply(
      'Samajh nahi aaya — try: "kitchen bada karo 2 feet", "bedroom 12x10 karo", "ek bathroom add karo", "pooja room hatao", "main door east side lagao", "plot 30x50 karo", "ghar dikhao", or "Jaipur sand colour".'
    ),
    source: "offline-rules",
  };
}
