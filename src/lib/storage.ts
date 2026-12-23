import type { SceneJSON } from "./scene";

const DRAFT_KEY = "buildfitai:studio-draft:v1";
const SAVED_KEY = "buildfitai:saved-designs:v1";

export interface SavedDesign {
  id: string;
  name: string;
  updatedAt: string;
  scene: SceneJSON;
}

function isValidSceneShape(value: unknown): value is SceneJSON {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<SceneJSON>;
  return (
    s.version === 1 &&
    !!s.plot &&
    typeof s.plot.w === "number" &&
    typeof s.plot.d === "number" &&
    Array.isArray(s.floors) &&
    s.floors.length > 0 &&
    Array.isArray(s.floors[0].rooms) &&
    !!s.style &&
    !!s.estimate
  );
}

function persistList(list: SavedDesign[]): SavedDesign[] {
  const capped = list.slice(0, 30);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SAVED_KEY, JSON.stringify(capped));
    } catch {
      // Ignore quota errors cleanly
    }
  }
  return capped;
}

export function loadDraftScene(): SceneJSON | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidSceneShape(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveDraftScene(scene: SceneJSON): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(scene));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function listSavedDesigns(): SavedDesign[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedDesign =>
        !!item &&
        typeof item === "object" &&
        typeof (item as SavedDesign).id === "string" &&
        typeof (item as SavedDesign).name === "string" &&
        isValidSceneShape((item as SavedDesign).scene)
    );
  } catch {
    return [];
  }
}

export function saveNamedDesign(name: string, scene: SceneJSON): SavedDesign[] {
  const existing = listSavedDesigns();
  const trimmed = name.trim() || `${scene.plot.w}×${scene.plot.d} Plan`;
  const entry: SavedDesign = {
    id: `design-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: trimmed,
    updatedAt: new Date().toISOString(),
    scene: JSON.parse(JSON.stringify(scene)) as SceneJSON,
  };
  return persistList([entry, ...existing]);
}

export function overwriteSavedDesign(id: string, scene: SceneJSON): SavedDesign[] {
  const next = listSavedDesigns().map((d) =>
    d.id === id
      ? {
          ...d,
          updatedAt: new Date().toISOString(),
          scene: JSON.parse(JSON.stringify(scene)) as SceneJSON,
        }
      : d
  );
  return persistList(next);
}

export function renameSavedDesign(id: string, newName: string): SavedDesign[] {
  const trimmed = newName.trim();
  if (!trimmed) return listSavedDesigns();
  const next = listSavedDesigns().map((d) =>
    d.id === id ? { ...d, name: trimmed, updatedAt: new Date().toISOString() } : d
  );
  return persistList(next);
}

export function duplicateSavedDesign(id: string): SavedDesign[] {
  const existing = listSavedDesigns();
  const src = existing.find((d) => d.id === id);
  if (!src) return existing;
  const copy: SavedDesign = {
    id: `design-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: `${src.name} (Copy)`,
    updatedAt: new Date().toISOString(),
    scene: JSON.parse(JSON.stringify(src.scene)) as SceneJSON,
  };
  return persistList([copy, ...existing]);
}

export function deleteNamedDesign(id: string): SavedDesign[] {
  return persistList(listSavedDesigns().filter((d) => d.id !== id));
}

export function encodeSceneToHash(scene: SceneJSON): string {
  const json = JSON.stringify(scene);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeSceneFromHash(hashString: string): SceneJSON | null {
  try {
    const match = hashString.match(/(?:^|[#&])scene=([A-Za-z0-9\-_]+)/);
    if (!match) return null;
    const base64 = match[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return isValidSceneShape(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function parseImportedScene(rawJson: string): SceneJSON | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    return isValidSceneShape(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
