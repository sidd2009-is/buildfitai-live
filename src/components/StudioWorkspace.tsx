"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  Box,
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Grid,
  HelpCircle,
  Home,
  Layers,
  MessageSquareText,
  Moon,
  Pencil,
  PencilRuler,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Share2,
  ShieldCheck,
  Sun,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import {
  FRONT_PALETTES,
  SAMPLE_SCENE,
  getBuiltUpAreaSqft,
  type CostTier,
  type Facing,
  type Opening,
  type RoomJSON,
  type RoomType,
  type SceneJSON,
  type WallSide,
} from "@/lib/scene";
import {
  PRESETS,
  clampRoomOpenings,
  cloneScene,
  scaleSceneToPlot,
} from "@/lib/presets";
import { validateScene } from "@/lib/validator";
import { COST_TIERS, formatLakhs } from "@/lib/cost";
import { computeItemisedBoq } from "@/lib/boq";
import { downloadPlanPng } from "@/lib/pngExport";
import {
  decodeSceneFromHash,
  deleteNamedDesign,
  duplicateSavedDesign,
  encodeSceneToHash,
  listSavedDesigns,
  loadDraftScene,
  overwriteSavedDesign,
  parseImportedScene,
  renameSavedDesign,
  saveDraftScene,
  saveNamedDesign,
  type SavedDesign,
} from "@/lib/storage";
import type { ChatPatchResponse } from "@/lib/chatEngine";
import type { draftBoxesToRooms } from "@/lib/planParser";
import { FloorPlan2D, formatFtIn } from "./FloorPlan2D";
import {
  ChatComposerBar,
  ChatHistoryPane,
  ChatZoomModal,
  useStudioChat,
} from "./ChatVoicePanel";
import { PlanUploadModal } from "./PlanUploadModal";
import { ReportModal } from "./ReportModal";

const HouseScene3D = dynamic(() => import("./HouseScene3D"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#090E17] text-slate-300">
      <div className="w-7 h-7 rounded-full border-2 border-slate-700 border-t-teal-400 animate-spin" />
      <p className="mt-2.5 text-[10px] font-mono uppercase tracking-wider text-slate-400">Loading 3D...</p>
    </div>
  ),
});

const PENDING_TRACE_STORAGE_KEY = "buildfitai_pending_trace_img";

type StudioMode = "view" | "edit";
type InspectorTab = "room" | "plot" | "checks";

const ROOM_TYPES: { id: RoomType; label: string }[] = [
  { id: "living", label: "Living" },
  { id: "dining", label: "Dining" },
  { id: "kitchen", label: "Kitchen" },
  { id: "bedroom", label: "Bedroom" },
  { id: "bathroom", label: "Bathroom" },
  { id: "pooja", label: "Pooja" },
  { id: "stair", label: "Staircase" },
  { id: "sitout", label: "Porch / Sit-out" },
  { id: "balcony", label: "Balcony" },
  { id: "parking", label: "Parking" },
];

const WALL_SIDES: WallSide[] = ["N", "E", "S", "W"];
const FACINGS: Facing[] = ["E", "N", "W", "S"];

function findOpenSpot(scene: SceneJSON, floorIndex: number, w: number, d: number): { x: number; y: number } {
  const { w: pw, d: pd } = scene.plot;
  const rooms = scene.floors[floorIndex]?.rooms ?? [];
  for (let y = 1; y <= pd - d - 0.5; y += 1) {
    for (let x = 1; x <= pw - w - 0.5; x += 1) {
      const collides = rooms.some((r) => {
        const ox = Math.min(x + w, r.x + r.w) - Math.max(x, r.x);
        const oy = Math.min(y + d, r.y + r.d) - Math.max(y, r.y);
        return ox > 0.05 && oy > 0.05;
      });
      if (!collides) return { x, y };
    }
  }
  return { x: Math.max(0, Math.min(pw - w, 2)), y: Math.max(0, Math.min(pd - d, 2)) };
}

export function StudioWorkspace() {
  const [scene, setScene] = useState<SceneJSON>(() => cloneScene(SAMPLE_SCENE));
  const [history, setHistory] = useState<SceneJSON[]>([]);
  const [future, setFuture] = useState<SceneJSON[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [studioMode, setStudioMode] = useState<StudioMode>("edit");
const [workflowStep,setWorkflowStep]=useState(3); const goStep=(n:number)=>{const v=Math.min(6,Math.max(1,n)); setWorkflowStep(v); setStudioMode(v===2?'edit':'view');};
  const [activeFloorIdx, setActiveFloorIdx] = useState<number>(0);
  const [peelUpperFloors, setPeelUpperFloors] = useState<boolean>(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>("living");
  const [selectedPresetId, setSelectedPresetId] = useState<string>("sample_2bhk");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("room");
  const [showGrid, setShowGrid] = useState(true);
  const [nightMode, setNightMode] = useState(false);
  const [stageProgress, setStageProgress] = useState(7);
  const [cameraResetKey, setCameraResetKey] = useState(0);

  const [plotDraftW, setPlotDraftW] = useState(SAMPLE_SCENE.plot.w);
  const [plotDraftD, setPlotDraftD] = useState(SAMPLE_SCENE.plot.d);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [pendingTraceImg, setPendingTraceImg] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [savedDesigns, setSavedDesigns] = useState<SavedDesign[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const planSvgRef = useRef<SVGSVGElement | null>(null);
  const roomSeqRef = useRef(0);
  const capture3DRef = useRef<(() => string | null) | null>(null);
  const registerCapture = useCallback((fn: (() => string | null) | null) => {
    capture3DRef.current = fn;
  }, []);
  const captureSnapshot = useCallback(() => capture3DRef.current?.() ?? null, []);

  // Hydrate from URL hash, query params (?preset=, ?mode=), pending uploaded plan, or localStorage draft
  useEffect(() => {
    const hashScene = decodeSceneFromHash(window.location.hash);
    const params = new URLSearchParams(window.location.search);
    const qPreset = params.get("preset");
    const qMode = params.get("mode");
    const matchedPreset = qPreset ? PRESETS.find((p) => p.id === qPreset) : null;
    const draftScene = hashScene || matchedPreset ? null : loadDraftScene();
    const initial =
      hashScene ??
      (matchedPreset ? cloneScene(matchedPreset.scene) : draftScene ?? cloneScene(SAMPLE_SCENE));

    let pendingImg: string | null = null;
    try {
      pendingImg = sessionStorage.getItem(PENDING_TRACE_STORAGE_KEY);
      if (pendingImg) sessionStorage.removeItem(PENDING_TRACE_STORAGE_KEY);
    } catch {
      pendingImg = null;
    }

    queueMicrotask(() => {
      setScene(initial);
      setPlotDraftW(initial.plot.w);
      setPlotDraftD(initial.plot.d);
      setSelectedRoomId(initial.floors[0].rooms[0]?.id ?? null);
      if (matchedPreset) setSelectedPresetId(matchedPreset.id);
      else if (hashScene || draftScene) setSelectedPresetId("custom");

      if (qMode === "view") setStudioMode("view");
      else if (qMode === "edit") setStudioMode("edit");
      else if (qMode === "boq") setReportOpen(true);
      else if (qMode === "trace" || pendingImg) {
        if (pendingImg) setPendingTraceImg(pendingImg);
        setUploadOpen(true);
      } else if (qMode === "chat") {
        window.setTimeout(() => document.getElementById("chat-command-input")?.focus(), 200);
      }

      setSavedDesigns(listSavedDesigns());
      setHydrated(true);
      if (hashScene) setToast("Loaded shared design from URL.");
      else if (pendingImg) setToast("Uploaded plan loaded into Trace overlay.");
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveDraftScene(scene);
  }, [scene, hydrated]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const safeFloorIdx = Math.min(activeFloorIdx, Math.max(0, scene.floors.length - 1));

  const commitScene = useCallback(
    (next: SceneJSON, recordUndo = true, markCustom = true) => {
      if (recordUndo) {
        setHistory((h) => [...h.slice(-39), scene]);
        setFuture([]);
      }
      if (markCustom) setSelectedPresetId("custom");
      setScene(next);
    },
    [scene]
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setFuture((f) => [scene, ...f.slice(0, 39)]);
      setScene(previous);
      setPlotDraftW(previous.plot.w);
      setPlotDraftD(previous.plot.d);
      setActiveFloorIdx((idx) => Math.min(idx, Math.max(0, previous.floors.length - 1)));
      return h.slice(0, -1);
    });
  }, [scene]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setHistory((h) => [...h.slice(-39), scene]);
      setScene(next);
      setPlotDraftW(next.plot.w);
      setPlotDraftD(next.plot.d);
      return f.slice(1);
    });
  }, [scene]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const dragSnapshotRef = useRef<SceneJSON | null>(null);
  const finalizeDrag = useCallback(() => {
    if (dragSnapshotRef.current) {
      const snap = dragSnapshotRef.current;
      setHistory((h) => [...h.slice(-39), snap]);
      setFuture([]);
      setSelectedPresetId("custom");
      dragSnapshotRef.current = null;
    }
  }, []);

  const handleMoveRoom = useCallback(
    (roomId: string, x: number, y: number, commit: boolean) => {
      if (!commit) {
        setScene((prev) => {
          if (!dragSnapshotRef.current) dragSnapshotRef.current = prev;
          return {
            ...prev,
            floors: prev.floors.map((fl, fi) =>
              fi === safeFloorIdx
                ? { ...fl, rooms: fl.rooms.map((r) => (r.id === roomId ? { ...r, x, y } : r)) }
                : fl
            ),
          };
        });
      } else {
        finalizeDrag();
      }
    },
    [safeFloorIdx, finalizeDrag]
  );

  const handleResizeRoom = useCallback(
    (roomId: string, rect: { x: number; y: number; w: number; d: number }, commit: boolean) => {
      if (!commit) {
        setScene((prev) => {
          if (!dragSnapshotRef.current) dragSnapshotRef.current = prev;
          return {
            ...prev,
            floors: prev.floors.map((fl, fi) =>
              fi === safeFloorIdx
                ? {
                    ...fl,
                    rooms: fl.rooms.map((r) =>
                      r.id === roomId ? clampRoomOpenings({ ...r, ...rect }) : r
                    ),
                  }
                : fl
            ),
          };
        });
      } else {
        finalizeDrag();
      }
    },
    [safeFloorIdx, finalizeDrag]
  );

  const handleMoveOpening = useCallback(
    (roomId: string, kind: "doors" | "windows", openingIdx: number, pos: number, commit: boolean) => {
      if (!commit) {
        setScene((prev) => {
          if (!dragSnapshotRef.current) dragSnapshotRef.current = prev;
          return {
            ...prev,
            floors: prev.floors.map((fl, fi) =>
              fi === safeFloorIdx
                ? {
                    ...fl,
                    rooms: fl.rooms.map((r) =>
                      r.id === roomId
                        ? {
                            ...r,
                            [kind]: r[kind].map((op, i) => (i === openingIdx ? { ...op, pos } : op)),
                          }
                        : r
                    ),
                  }
                : fl
            ),
          };
        });
      } else {
        finalizeDrag();
      }
    },
    [safeFloorIdx, finalizeDrag]
  );

  const updateRoom = (roomId: string, patch: Partial<RoomJSON>) => {
    const next: SceneJSON = {
      ...scene,
      floors: scene.floors.map((fl, fi) =>
        fi === safeFloorIdx
          ? {
              ...fl,
              rooms: fl.rooms.map((r) => {
                if (r.id !== roomId) return r;
                const merged = { ...r, ...patch };
                merged.w = Math.max(3, Math.min(scene.plot.w, merged.w));
                merged.d = Math.max(3, Math.min(scene.plot.d, merged.d));
                merged.x = Math.max(0, Math.min(scene.plot.w - merged.w, merged.x));
                merged.y = Math.max(0, Math.min(scene.plot.d - merged.d, merged.y));
                return clampRoomOpenings(merged);
              }),
            }
          : fl
      ),
    };
    commitScene(next);
  };

  const handleAddRoom = () => {
    const currentRooms = scene.floors[safeFloorIdx].rooms;
    const idx = currentRooms.length + 1;
    const w = Math.min(10, Math.max(6, Math.round(scene.plot.w * 0.3)));
    const d = Math.min(10, Math.max(6, Math.round(scene.plot.d * 0.2)));
    const spot = findOpenSpot(scene, safeFloorIdx, w, d);
    roomSeqRef.current += 1;
    const newRoom: RoomJSON = {
      id: `f${safeFloorIdx}_room_${roomSeqRef.current}`,
      label: `Room ${idx}`,
      type: "bedroom",
      x: spot.x,
      y: spot.y,
      w,
      d,
      doors: [{ wall: "N", pos: 1, w: 3 }],
      windows: [{ wall: "E", pos: 1.5, w: 3 }],
    };
    commitScene({
      ...scene,
      floors: scene.floors.map((fl, fi) =>
        fi === safeFloorIdx ? { ...fl, rooms: [...fl.rooms, newRoom] } : fl
      ),
    });
    setSelectedRoomId(newRoom.id);
    setInspectorTab("room");
    setToast(`Added ${newRoom.label}. Drag or resize with handles.`);
  };

  const handleDeleteRoom = (roomId: string) => {
    const rooms = scene.floors[safeFloorIdx].rooms;
    if (rooms.length <= 1) {
      setToast("Keep at least one room on this floor.");
      return;
    }
    const remaining = rooms.filter((r) => r.id !== roomId);
    commitScene({
      ...scene,
      floors: scene.floors.map((fl, fi) =>
        fi === safeFloorIdx ? { ...fl, rooms: remaining } : fl
      ),
    });
    setSelectedRoomId(remaining[0]?.id ?? null);
  };

  const handleAddFloor = () => {
    if (scene.floors.length >= 3) {
      setToast("Supports up to 3 floors (G+2).");
      return;
    }
    const top = scene.floors[scene.floors.length - 1];
    const lvl = scene.floors.length;
    const label = lvl === 1 ? "First Floor" : "Second Floor";
    const clonedRooms = top.rooms.map((r) => ({
      ...r,
      id: `f${lvl}_${r.id.replace(/^f\d+_/, "")}`,
      type: r.type === "sitout" ? ("balcony" as const) : r.type === "kitchen" ? ("bedroom" as const) : r.type,
      label: r.type === "sitout" ? "Balcony" : r.type === "kitchen" ? "Upper Bed" : r.label,
    }));
    const next: SceneJSON = {
      ...scene,
      floors: [...scene.floors, { level: lvl, label, heightFt: 10, rooms: clonedRooms }],
    };
    commitScene(next);
    setActiveFloorIdx(lvl);
    setPeelUpperFloors(false);
    setCameraResetKey((k) => k + 1);
    setToast(`Added ${label} (${next.floors.length} floors).`);
  };

  const handleRemoveTopFloor = () => {
    if (scene.floors.length <= 1) return;
    const trimmed = scene.floors.slice(0, -1);
    commitScene({ ...scene, floors: trimmed });
    setActiveFloorIdx(trimmed.length - 1);
    setCameraResetKey((k) => k + 1);
    setToast(`Removed top floor (${trimmed.length} floor(s) left).`);
  };

  const handleAddOpening = (room: RoomJSON, kind: "doors" | "windows") => {
    const wall: WallSide = "E";
    const defaultW = kind === "doors" ? 3 : 3.5;
    const op: Opening = {
      wall,
      pos: Math.max(0.5, Math.round((room.d - defaultW) / 2)),
      w: Math.min(defaultW, Math.max(1.5, room.d - 1)),
    };
    updateRoom(room.id, { [kind]: [...room[kind], op] });
  };

  const handleUpdateOpening = (room: RoomJSON, kind: "doors" | "windows", idx: number, patch: Partial<Opening>) => {
    updateRoom(room.id, {
      [kind]: room[kind].map((op, i) => (i === idx ? { ...op, ...patch } : op)),
    });
  };

  const handleDeleteOpening = (room: RoomJSON, kind: "doors" | "windows", idx: number) => {
    updateRoom(room.id, { [kind]: room[kind].filter((_, i) => i !== idx) });
  };

  const handleLoadPreset = (presetId: string) => {
    if (presetId === "custom") return;
    const found = PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    const fresh = cloneScene(found.scene);
    commitScene(fresh, true, false);
    setSelectedPresetId(presetId);
    setActiveFloorIdx(0);
    setPeelUpperFloors(false);
    setPlotDraftW(fresh.plot.w);
    setPlotDraftD(fresh.plot.d);
    setSelectedRoomId(fresh.floors[0].rooms[0]?.id ?? null);
    setStageProgress(7);
    setCameraResetKey((k) => k + 1);
    setToast(`Loaded ${found.label}`);
  };

  const handleScalePlot = () => {
    const next = scaleSceneToPlot(scene, plotDraftW, plotDraftD);
    commitScene(next);
    setPlotDraftW(next.plot.w);
    setPlotDraftD(next.plot.d);
    setCameraResetKey((k) => k + 1);
    setToast(`Adjusted layout to ${next.plot.w}×${next.plot.d} ft.`);
  };

  const handleApplyChatPatch = useCallback(
    (res: ChatPatchResponse) => {
      if (res.nextScene) {
        commitScene(res.nextScene);
        setPlotDraftW(res.nextScene.plot.w);
        setPlotDraftD(res.nextScene.plot.d);
        if (res.nextScene.floors.length > scene.floors.length) {
          setActiveFloorIdx(res.nextScene.floors.length - 1);
          setPeelUpperFloors(false);
          setCameraResetKey((k) => k + 1);
        }
      }
      if (res.uiAction?.nightMode !== undefined) setNightMode(res.uiAction.nightMode);
      if (res.uiAction?.stageProgress !== undefined) {
        setStageProgress(res.uiAction.stageProgress);
        setCameraResetKey((k) => k + 1);
      }
      if (res.uiAction?.focusRoomId) setSelectedRoomId(res.uiAction.focusRoomId);
      if (res.uiAction?.openTab && res.uiAction.openTab !== "chat") {
        setStudioMode("edit");
        setInspectorTab(res.uiAction.openTab);
      }
    },
    [commitScene, scene.floors.length]
  );

  const chat = useStudioChat({
    scene,
    floorIndex: safeFloorIdx,
    onApplyPatch: handleApplyChatPatch,
    capture3DSnapshot: captureSnapshot,
  });

  const handleApplyParsedPlan = (
    plotW: number,
    plotD: number,
    rooms: ReturnType<typeof draftBoxesToRooms>
  ) => {
    const next: SceneJSON = {
      ...scene,
      plot: { ...scene.plot, w: plotW, d: plotD },
      floors: [{ level: 0, label: "Ground Floor", heightFt: 10.5, rooms }],
    };
    commitScene(next);
    setActiveFloorIdx(0);
    setPlotDraftW(plotW);
    setPlotDraftD(plotD);
    setSelectedRoomId(rooms[0]?.id ?? null);
    setStageProgress(7);
    setStudioMode("edit");
    setCameraResetKey((k) => k + 1);
    setToast(`Converted ${rooms.length} traced rooms to 2D & 3D!`);
  };

  const handleDownloadPng = async () => {
    if (!planSvgRef.current) {
      setToast("Switch to Edit mode to export 2D plan PNG.");
      return;
    }
    const ok = await downloadPlanPng(planSvgRef.current, scene, safeFloorIdx);
    setToast(ok ? "Downloaded 2D plan PNG!" : "PNG export failed.");
  };

  const handleShareLink = async () => {
    const encoded = encodeSceneToHash(scene);
    const url = `${window.location.origin}${window.location.pathname}#scene=${encoded}`;
    window.history.replaceState(null, "", `#scene=${encoded}`);
    try {
      await navigator.clipboard.writeText(url);
      setToast("Shareable design link copied!");
    } catch {
      setToast("Link updated in address bar.");
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(scene, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `buildfitai-${scene.plot.w}x${scene.plot.d}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setToast("Downloaded project JSON.");
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseImportedScene(text);
    if (!parsed) {
      setToast("Invalid Scene JSON file.");
      return;
    }
    commitScene(parsed);
    setActiveFloorIdx(0);
    setPlotDraftW(parsed.plot.w);
    setPlotDraftD(parsed.plot.d);
    setSelectedRoomId(parsed.floors[0].rooms[0]?.id ?? null);
    setCameraResetKey((k) => k + 1);
    setToast(`Imported ${file.name}.`);
    e.target.value = "";
  };

  const builtUpSqft = useMemo(() => getBuiltUpAreaSqft(scene), [scene]);
  const issues = useMemo(() => validateScene(scene), [scene]);
  const errorCount = issues.filter((i) => i.level === "error").length;
  const boqSummary = useMemo(
    () => computeItemisedBoq(scene, scene.estimate.tier),
    [scene]
  );

  const selectedRoom =
    scene.floors[safeFloorIdx]?.rooms.find((r) => r.id === selectedRoomId) ?? null;

  const focusChatInput = () => {
    document.getElementById("chat-command-input")?.focus();
  };

  const sidebarBtnClass = (active: boolean) =>
    `w-full flex flex-col items-center justify-center gap-1 rounded-xl py-2 px-1 text-[9px] font-medium transition cursor-pointer ${
      active
        ? "bg-teal-400/16 text-teal-300 border border-teal-400/40 shadow-[0_0_16px_-6px_rgba(45,212,191,0.5)]"
        : "text-slate-400 hover:text-white hover:bg-white/8 border border-transparent"
    }`;

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)] lg:overflow-hidden pb-14 lg:pb-0">
      {/* Dark Spatial Studio Top Bar */}
      <header className="shrink-0 h-14 obsidian-bar border-b px-2.5 sm:px-4 flex items-center justify-between gap-2 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/"
            className="inline-flex items-center gap-2 shrink-0 group"
            title="Back to Home"
            aria-label="BuildFitAI Home"
          >
            <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="28" height="28" rx="8" fill="#111827" stroke="rgba(45,212,191,0.45)" strokeWidth="1.2" />
              <path d="M16 6.8L25 11.8V21.2L16 26.2L7 21.2V11.8L16 6.8Z" stroke="#F8FAFC" strokeWidth="1.9" strokeLinejoin="round" />
              <path d="M7 11.8L16 16.8L25 11.8" stroke="#2DD4BF" strokeWidth="1.9" strokeLinejoin="round" />
              <line x1="16" y1="16.8" x2="16" y2="26.2" stroke="#2DD4BF" strokeWidth="1.9" />
            </svg>
            <span className="hidden sm:inline font-display font-bold text-sm tracking-[-0.02em] text-white">
              BuildFit<span className="text-teal-400">AI</span>
            </span>
          </Link>

          <span className="hidden sm:inline-block w-px h-5 bg-white/12" aria-hidden="true" />

          <select
            id="preset-select"
            aria-label="Choose home preset"
            value={selectedPresetId}
            onChange={(e) => handleLoadPreset(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#121927] px-2 py-1.5 text-xs font-medium text-white max-w-[132px] sm:max-w-[180px] cursor-pointer focus:border-teal-400 outline-none"
          >
            {selectedPresetId === "custom" && (
              <option value="custom">Custom ({scene.plot.w}×{scene.plot.d})</option>
            )}
            {PRESETS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>

          {/* Desktop View / Edit Toggle */}
          <div className="hidden lg:flex items-center rounded-lg bg-white/6 p-0.5 border border-white/10">
            <button
              id="btn-mode-view"
              type="button"
              onClick={() => setStudioMode("view")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                studioMode === "view"
                  ? "bg-white text-slate-950 font-semibold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View</span>
            </button>
            <button
              id="btn-mode-edit"
              type="button"
              onClick={() => setStudioMode("edit")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                studioMode === "edit"
                  ? "bg-teal-400 text-slate-950 font-bold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <PencilRuler className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-1">
            <button
              id="btn-undo"
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="p-1.5 rounded-lg border border-white/12 bg-white/5 text-slate-200 disabled:opacity-30 hover:bg-white/12 cursor-pointer"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              id="btn-redo"
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              className="p-1.5 rounded-lg border border-white/12 bg-white/5 text-slate-200 disabled:opacity-30 hover:bg-white/12 cursor-pointer"
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center live geometry stats */}
        <div className="hidden xl:flex items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
          <span>
            {scene.floors.length}F · <strong className="text-white">{builtUpSqft.toLocaleString("en-IN")} sf</strong>
          </span>
          <span className="text-white/20">|</span>
          <strong className="text-teal-300">{formatLakhs(boqSummary.lowInr)}–{formatLakhs(boqSummary.highInr)}</strong>
          <button
            type="button"
            onClick={() => {
              setStudioMode("edit");
              setInspectorTab("checks");
            }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border cursor-pointer transition ${
              errorCount > 0
                ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                : issues.length > 0
                  ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                  : "bg-teal-400/15 border-teal-400/40 text-teal-300"
            }`}
          >
            {issues.length === 0 ? <ShieldCheck className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            <span>{issues.length === 0 ? "0 issues" : `${issues.length} check(s)`}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            id="btn-open-upload"
            type="button"
            onClick={() => setUploadOpen(true)}
            className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 hover:bg-white/12 text-slate-200 px-2.5 py-1.5 text-xs font-medium cursor-pointer"
            title="Trace 2D plan image"
            aria-label="Trace plan image"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Trace</span>
          </button>
          <button
            id="btn-open-report"
            type="button"
            onClick={() => setReportOpen(true)}
            className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 hover:bg-white/12 text-slate-200 px-2.5 py-1.5 text-xs font-medium cursor-pointer"
            title="Export PNG/PDF & Itemised BOQ"
            aria-label="Export BOQ and PDF"
          >
            <FileText className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">BOQ / PDF</span>
          </button>
          <button
            id="btn-open-saved"
            type="button"
            onClick={() => {
              setSavedDesigns(listSavedDesigns());
              setDrawerOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 hover:bg-white/12 text-slate-200 p-1.5 sm:px-2 sm:py-1.5 text-xs font-medium cursor-pointer"
            title="Saved projects"
            aria-label="Saved projects"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>
          <button
            id="btn-share-design"
            type="button"
            onClick={handleShareLink}
            className="inline-flex items-center gap-1.5 rounded-full cta-glow text-slate-950 px-3 sm:px-3.5 py-1.5 text-xs font-bold cursor-pointer"
            title="Copy shareable link"
            aria-label="Share design link"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>
        </div>
      </header>
<nav aria-label="Workflow progress" className="shrink-0 border-b border-white/10 bg-black/30 px-3 py-2">
<div className="mx-auto flex max-w-6xl items-center gap-2">
<button type="button" onClick={()=>goStep(workflowStep-1)} disabled={workflowStep===1} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">Back</button>
<ol className="flex flex-1 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] sm:text-xs">
{['Upload','2D Edit','3D View','Chat / Voice','Cost','Save / Export'].map((label,i)=>(<li key={label} aria-current={workflowStep===i+1?'step':undefined} className={workflowStep===i+1?'font-bold text-teal-300':'text-slate-400'}>{i+1}. {label}</li>))}
</ol>
<button type="button" onClick={()=>goStep(workflowStep+1)} disabled={workflowStep===6} className="rounded-lg bg-teal-400 px-3 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40">Next</button>
</div><div className="mx-auto mt-2 h-1 max-w-6xl rounded bg-white/10"><div className="h-1 rounded bg-teal-300 transition-all" style={{width:`${(workflowStep/6)*100}%`}} /></div></nav>


      {/* Neural4D/Krea-style Studio Body: [ Left Icon Rail ] + [ Main Responsive CSS Grid ] */}
      <div className="flex-1 min-h-0 flex">
        {/* Desktop Left Icon Sidebar Navigation */}
        <nav
          aria-label="Studio tools sidebar"
          className="hidden lg:flex w-[68px] shrink-0 flex-col items-center justify-between gap-2 py-3 px-1.5 bg-[#070A0F] border-r border-white/10"
        >
          <div className="w-full space-y-1.5">
            <Link href="/" className={sidebarBtnClass(false)} title="Back to Home">
              <Home className="w-4 h-4" />
              <span>Home</span>
            </Link>
            <button
              id="nav-2d-edit"
              type="button"
              onClick={() => {
                setStudioMode("edit");
                setInspectorTab("room");
              }}
              className={sidebarBtnClass(studioMode === "edit" && !reportOpen && !uploadOpen && !drawerOpen)}
              title="2D Floor Plan Editor"
            >
              <PencilRuler className="w-4 h-4" />
              <span>2D Edit</span>
            </button>
            <button
              id="nav-3d-view"
              type="button"
              onClick={() => setStudioMode("view")}
              className={sidebarBtnClass(studioMode === "view" && !reportOpen && !uploadOpen && !drawerOpen)}
              title="3D View Mode"
            >
              <Box className="w-4 h-4" />
              <span>3D View</span>
            </button>
            <button
              id="nav-chat"
              type="button"
              onClick={focusChatInput}
              className={sidebarBtnClass(false)}
              title="Focus chat and voice"
            >
              <MessageSquareText className="w-4 h-4" />
              <span>Chat</span>
            </button>
            <button
              id="nav-projects"
              type="button"
              onClick={() => {
                setSavedDesigns(listSavedDesigns());
                setDrawerOpen(true);
              }}
              className={sidebarBtnClass(drawerOpen)}
              title="Saved Projects"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Projects</span>
            </button>
            <button
              id="nav-export"
              type="button"
              onClick={() => setReportOpen(true)}
              className={sidebarBtnClass(reportOpen)}
              title="Export PNG/PDF & Simple BOQ"
            >
              <FileText className="w-4 h-4" />
              <span>Export</span>
            </button>
            <button
              id="nav-trace"
              type="button"
              onClick={() => setUploadOpen(true)}
              className={sidebarBtnClass(uploadOpen)}
              title="Trace Plan Image"
            >
              <Upload className="w-4 h-4" />
              <span>Trace</span>
            </button>
          </div>

          <button
            id="nav-help"
            type="button"
            onClick={() => setHelpOpen(true)}
            className={sidebarBtnClass(helpOpen)}
            title="Chat commands and help"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Help</span>
          </button>
        </nav>

        {/*
          Single-instance Responsive CSS Grid Workspace:
          - Desktop EDIT: [ 2D CAD + Inspector (390px) ] [ 3D Stage CENTRE (1fr) ] [ AI Chat+Voice RIGHT (340px) ]
          - Desktop VIEW: [ 3D Stage CENTRE (1fr) ] [ AI Chat+Voice RIGHT (380px) ]
          - Mobile BOTH VIEW & EDIT:
              Row 1: [ Live 3D Stage (50%) | Live AI Chat History (50%) ] (236px)
              Row 2: [ Full-width Chips + Dark Input + Voice Mic + Send ]
              Row 3: [ View Mode | Edit 2D Plan + Undo/Redo ]
              Row 4: [ Edit: 2D CAD + Inspector | View: Stage & Quick Cards ]
        */}
        <main
          className={`flex-1 min-w-0 min-h-0 grid grid-cols-2 lg:grid-rows-[minmax(0,1fr)_auto] ${
            studioMode === "edit"
              ? "lg:grid-cols-[380px_minmax(0,1fr)_340px] xl:grid-cols-[410px_minmax(0,1fr)_360px]"
              : "lg:grid-cols-[minmax(0,1fr)_370px] xl:grid-cols-[minmax(0,1fr)_395px]"
          }`}
        >
          {/* LIVE 3D STAGE (mounted ONCE — always visible beside Chat+Voice!) */}
          <section
            aria-label="3D House Stage"
            className={`col-start-1 row-start-1 h-[236px] sm:h-[290px] relative bg-[#0A111B] border-r border-b lg:border-b-0 border-white/10 overflow-hidden ${
              studioMode === "edit"
                ? "lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:h-full"
                : "lg:col-start-1 lg:row-start-1 lg:row-span-2 lg:h-full"
            }`}
          >
            <HouseScene3D
              scene={scene}
              progress={stageProgress}
              nightMode={nightMode}
              cameraResetKey={cameraResetKey}
              selectedRoomId={selectedRoomId}
              enableZoom
              maxVisibleFloor={peelUpperFloors ? safeFloorIdx : null}
              onRegisterCapture={registerCapture}
            />

            {/* Floating dark glass 3D pills */}
            <div className="absolute top-2 left-2 right-2 lg:top-3 lg:left-3 lg:right-3 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
              <div className="pointer-events-auto flex items-center gap-1 lg:gap-1.5">
                <button
                  type="button"
                  onClick={() => setNightMode((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full px-2 py-1 lg:px-3 lg:py-1.5 text-[10px] lg:text-[11px] font-medium bg-[#070A0F]/80 text-white border border-white/15 shadow-md backdrop-blur-md cursor-pointer hover:bg-[#070A0F]"
                  aria-label="Toggle day or dusk lighting"
                >
                  {nightMode ? <Sun className="w-3 h-3 text-amber-400" /> : <Moon className="w-3 h-3 text-teal-300" />}
                  <span className="hidden sm:inline">{nightMode ? "Day" : "Dusk"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStageProgress(stageProgress >= 7.8 ? 7 : 8);
                    setCameraResetKey((k) => k + 1);
                  }}
                  className={`rounded-full px-2 py-1 lg:px-3 lg:py-1.5 text-[10px] lg:text-[11px] font-medium border shadow-md backdrop-blur-md cursor-pointer ${
                    stageProgress >= 7.8
                      ? "bg-teal-400 text-slate-950 border-teal-300 font-semibold"
                      : "bg-[#070A0F]/80 text-white border-white/15"
                  }`}
                >
                  {stageProgress >= 7.8 ? "Ext" : "In"}
                </button>
                <button
                  type="button"
                  onClick={() => setCameraResetKey((k) => k + 1)}
                  className="rounded-full p-1 lg:p-1.5 bg-[#070A0F]/80 text-slate-200 border border-white/15 shadow-md backdrop-blur-md cursor-pointer hover:text-white"
                  aria-label="Reset 3D camera"
                >
                  <RotateCcw className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
                </button>
              </div>

              <div className="hidden lg:flex pointer-events-auto items-center gap-2 rounded-full bg-[#070A0F]/80 border border-white/15 shadow-md backdrop-blur-md px-3 py-1.5">
                <span className="font-mono text-[10px] uppercase text-slate-400">Stage</span>
                <input
                  type="range"
                  min={1}
                  max={8}
                  step={0.1}
                  value={stageProgress}
                  onChange={(e) => setStageProgress(Number(e.target.value))}
                  className="w-24 studio-range"
                  aria-label="3D build stage"
                />
              </div>
            </div>

            {/* Bottom-left live dimensions pill */}
            <div className="hidden lg:flex absolute bottom-3 left-3 items-center gap-2 rounded-full bg-[#070A0F]/85 border border-white/12 text-slate-200 px-3 py-1.5 text-[10px] font-mono backdrop-blur-md pointer-events-none">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
              <span>
                {scene.plot.w}×{scene.plot.d} ft · {scene.plot.facing}-facing · {scene.floors.length}F
              </span>
            </div>
          </section>

          {/* PERSISTENT AI CHAT HISTORY (right beside 3D on both mobile & desktop, View & Edit!) */}
          <ChatHistoryPane
            chat={chat}
            floorIndex={safeFloorIdx}
            className={`col-start-2 row-start-1 h-[236px] sm:h-[290px] border-b lg:border-b-0 lg:border-l border-white/10 ${
              studioMode === "edit"
                ? "lg:col-start-3 lg:row-start-1 lg:h-full"
                : "lg:col-start-2 lg:row-start-1 lg:h-full"
            }`}
          />

          {/* PERSISTENT CHAT INPUT + VOICE MIC + SEND BAR */}
          <ChatComposerBar
            chat={chat}
            className={`col-span-2 row-start-2 lg:border-l border-white/10 ${
              studioMode === "edit"
                ? "lg:col-span-1 lg:col-start-3 lg:row-start-2"
                : "lg:col-span-1 lg:col-start-2 lg:row-start-2"
            }`}
          />

          {/* MOBILE VIEW / EDIT MODE SWITCHER */}
          <div className="lg:hidden col-span-2 row-start-3 flex items-center justify-between gap-2 px-2.5 py-2 bg-[#080C13] border-y border-white/10">
            <div className="flex items-center gap-1 bg-[#111827] rounded-lg p-0.5 border border-white/10 flex-1">
              <button
                id="btn-mobile-mode-view"
                type="button"
                onClick={() => setStudioMode("view")}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                  studioMode === "view"
                    ? "bg-white text-slate-950 font-semibold"
                    : "text-slate-400"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>View Mode</span>
              </button>
              <button
                id="btn-mobile-mode-edit"
                type="button"
                onClick={() => setStudioMode("edit")}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
                  studioMode === "edit"
                    ? "bg-teal-400 text-slate-950 font-bold"
                    : "text-slate-400"
                }`}
              >
                <PencilRuler className="w-3.5 h-3.5" />
                <span>Edit 2D Plan</span>
              </button>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                className="p-1.5 rounded-lg bg-[#111827] border border-white/10 text-slate-200 disabled:opacity-35"
                aria-label="Undo"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={future.length === 0}
                className="p-1.5 rounded-lg bg-[#111827] border border-white/10 text-slate-200 disabled:opacity-35"
                aria-label="Redo"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* EDIT MODE: DARK 2D CAD EDITOR + INSPECTOR (Room | Plot & Cost | Checks) */}
          <aside
            aria-label="2D Plan Editor and Properties"
            className={`${
              studioMode === "edit" ? "flex" : "hidden"
            } col-span-2 row-start-4 lg:col-span-1 lg:col-start-1 lg:row-start-1 lg:row-span-2 lg:h-full lg:min-h-0 flex-col bg-[#0B1019] border-r border-white/10`}
          >
            {/* 2D CAD Canvas Header */}
            <div className="shrink-0 px-3 py-2 flex items-center justify-between gap-2 border-b border-white/10 bg-[#0E1522]">
              <div className="flex items-center gap-1">
                {scene.floors.map((fl, fi) => (
                  <button
                    key={fl.level}
                    id={`floor-tab-${fi}`}
                    type="button"
                    onClick={() => {
                      setActiveFloorIdx(fi);
                      setSelectedRoomId(fl.rooms[0]?.id ?? null);
                    }}
                    className={`px-2 py-1 rounded-md text-[10px] font-mono font-semibold cursor-pointer border ${
                      safeFloorIdx === fi
                        ? "bg-teal-400 text-slate-950 border-teal-300"
                        : "bg-white/5 text-slate-300 border-white/10 hover:text-white"
                    }`}
                  >
                    F{fl.level}
                  </button>
                ))}
                {scene.floors.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setPeelUpperFloors((v) => !v)}
                    className={`ml-1 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono cursor-pointer border ${
                      peelUpperFloors
                        ? "bg-indigo-500 text-white border-indigo-400"
                        : "bg-white/5 border-white/10 text-slate-300"
                    }`}
                  >
                    <Layers className="w-3 h-3" />
                    <span>Peel</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  id="btn-download-png"
                  type="button"
                  onClick={() => void handleDownloadPng()}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-mono cursor-pointer border border-white/12 bg-white/6 hover:bg-white/12 text-slate-200"
                  title="Download 2D floor plan PNG"
                >
                  <Download className="w-3 h-3" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowGrid((g) => !g)}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-mono cursor-pointer border ${
                    showGrid
                      ? "bg-white text-slate-950 border-white font-semibold"
                      : "bg-white/6 border-white/12 text-slate-300"
                  }`}
                >
                  <Grid className="w-3 h-3" />
                  <span>Grid</span>
                </button>
              </div>
            </div>

            {/* Dark Blueprint CAD Sheet */}
            <div className="shrink-0 lg:shrink lg:flex-[1.2] lg:min-h-0 overflow-auto p-2 bg-[#070B12] border-b border-white/10 flex items-center justify-center">
              <div className="w-full max-w-[340px] lg:max-w-[260px] xl:max-w-[300px]">
                <FloorPlan2D
                  scene={scene}
                  variant="blueprint"
                  floorIndex={safeFloorIdx}
                  selectedRoomId={selectedRoomId}
                  onSelectRoom={(room) => setSelectedRoomId(room.id)}
                  onMoveRoom={handleMoveRoom}
                  onResizeRoom={handleResizeRoom}
                  onMoveOpening={handleMoveOpening}
                  svgRefExternal={planSvgRef}
                  showGrid={showGrid}
                  className="rounded-xl border border-white/12 shadow-lg"
                />
              </div>
            </div>

            {/* Dark Inspector Sub-tabs */}
            <div className="flex-1 lg:flex-[0.8] min-h-0 flex flex-col bg-[#0B1019]">
              <div className="shrink-0 grid grid-cols-3 border-b border-white/10 text-[11px] font-medium bg-[#0E1522]">
                {([
                  { id: "room", label: "Room" },
                  { id: "plot", label: "Plot & Cost" },
                  { id: "checks", label: issues.length > 0 ? `Checks (${issues.length})` : "Checks" },
                ] as { id: InspectorTab; label: string }[]).map((tab) => (
                  <button
                    key={tab.id}
                    id={`tab-${tab.id}`}
                    type="button"
                    onClick={() => setInspectorTab(tab.id)}
                    className={`py-2 border-b-2 transition cursor-pointer ${
                      inspectorTab === tab.id
                        ? "border-teal-400 text-teal-300 bg-[#0B1019] font-semibold"
                        : "border-transparent text-slate-400 hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 lg:overflow-y-auto p-3 space-y-3.5 text-slate-200">
                {inspectorTab === "room" && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                        F{safeFloorIdx} Rooms ({scene.floors[safeFloorIdx].rooms.length})
                      </span>
                      <button
                        id="btn-add-room"
                        type="button"
                        onClick={handleAddRoom}
                        className="inline-flex items-center gap-1 rounded-md bg-teal-400/15 border border-teal-400/35 text-teal-200 hover:bg-teal-400 hover:text-slate-950 px-2.5 py-1 text-xs font-medium cursor-pointer transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {scene.floors[safeFloorIdx].rooms.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setSelectedRoomId(r.id)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer transition ${
                            r.id === selectedRoomId
                              ? "bg-teal-400 text-slate-950 border-teal-300 font-semibold"
                              : "bg-white/5 text-slate-300 border-white/10 hover:border-white/25"
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>

                    {selectedRoom && (
                      <div className="space-y-3.5 border-t border-white/10 pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-teal-300 font-semibold tabular-nums">
                            {formatFtIn(selectedRoom.w)} × {formatFtIn(selectedRoom.d)} · {Math.round(selectedRoom.w * selectedRoom.d)} sf
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteRoom(selectedRoom.id)}
                            className="inline-flex items-center gap-1 text-[11px] text-amber-400 hover:text-amber-200 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="col-span-2">
                            <label htmlFor="room-label-input" className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                              Room Name
                            </label>
                            <input
                              id="room-label-input"
                              type="text"
                              value={selectedRoom.label}
                              onChange={(e) => updateRoom(selectedRoom.id, { label: e.target.value })}
                              className="w-full rounded-lg border border-white/12 bg-[#131B2A] text-white px-2.5 py-1.5 text-sm outline-none focus:border-teal-400"
                            />
                          </div>
                          <div className="col-span-2">
                            <label htmlFor="room-type-select" className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                              Type
                            </label>
                            <select
                              id="room-type-select"
                              value={selectedRoom.type}
                              onChange={(e) => updateRoom(selectedRoom.id, { type: e.target.value as RoomType })}
                              className="w-full rounded-lg border border-white/12 bg-[#131B2A] text-white px-2.5 py-1.5 text-sm outline-none focus:border-teal-400"
                            >
                              {ROOM_TYPES.map((rt) => (
                                <option key={rt.id} value={rt.id}>{rt.label}</option>
                              ))}
                            </select>
                          </div>
                          {([
                            { key: "w", label: "Width (ft)" },
                            { key: "d", label: "Depth (ft)" },
                            { key: "x", label: "X East (ft)" },
                            { key: "y", label: "Y North (ft)" },
                          ] as const).map(({ key, label }) => (
                            <div key={key}>
                              <label htmlFor={`room-${key}-input`} className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                                {label}
                              </label>
                              <input
                                id={`room-${key}-input`}
                                type="number"
                                step={0.5}
                                value={selectedRoom[key]}
                                onChange={(e) => updateRoom(selectedRoom.id, { [key]: Number(e.target.value) })}
                                className="w-full rounded-lg border border-white/12 bg-[#131B2A] text-white px-2.5 py-1.5 font-mono text-sm tabular-nums outline-none focus:border-teal-400"
                              />
                            </div>
                          ))}
                        </div>

                        <div className="border-t border-white/10 pt-2.5 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] uppercase text-slate-400">
                              Doors ({selectedRoom.doors.length})
                            </span>
                            <button type="button" onClick={() => handleAddOpening(selectedRoom, "doors")} className="text-[11px] font-medium text-teal-300 hover:underline cursor-pointer">
                              + Door
                            </button>
                          </div>
                          {selectedRoom.doors.map((door, di) => (
                            <div key={`door-${di}`} className="grid grid-cols-12 gap-1.5 items-center text-xs">
                              <select value={door.wall} onChange={(e) => handleUpdateOpening(selectedRoom, "doors", di, { wall: e.target.value as WallSide })} className="col-span-3 rounded border border-white/12 bg-[#131B2A] text-white px-1 py-1 font-mono" aria-label="Door wall">
                                {WALL_SIDES.map((ws) => <option key={ws} value={ws}>{ws}</option>)}
                              </select>
                              <input type="number" step={0.5} value={door.pos} onChange={(e) => handleUpdateOpening(selectedRoom, "doors", di, { pos: Number(e.target.value) })} className="col-span-4 rounded border border-white/12 bg-[#131B2A] text-white px-1.5 py-1 font-mono" aria-label="Door offset" />
                              <input type="number" step={0.5} value={door.w} onChange={(e) => handleUpdateOpening(selectedRoom, "doors", di, { w: Number(e.target.value) })} className="col-span-3 rounded border border-white/12 bg-[#131B2A] text-white px-1.5 py-1 font-mono" aria-label="Door width" />
                              <button type="button" onClick={() => handleDeleteOpening(selectedRoom, "doors", di)} className="col-span-2 flex justify-center text-slate-400 hover:text-amber-400 cursor-pointer" aria-label="Delete door">
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        <div className="border-t border-white/10 pt-2.5 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] uppercase text-slate-400">
                              Windows ({selectedRoom.windows.length})
                            </span>
                            <button type="button" onClick={() => handleAddOpening(selectedRoom, "windows")} className="text-[11px] font-medium text-teal-300 hover:underline cursor-pointer">
                              + Window
                            </button>
                          </div>
                          {selectedRoom.windows.map((win, wi) => (
                            <div key={`win-${wi}`} className="grid grid-cols-12 gap-1.5 items-center text-xs">
                              <select value={win.wall} onChange={(e) => handleUpdateOpening(selectedRoom, "windows", wi, { wall: e.target.value as WallSide })} className="col-span-3 rounded border border-white/12 bg-[#131B2A] text-white px-1 py-1 font-mono" aria-label="Window wall">
                                {WALL_SIDES.map((ws) => <option key={ws} value={ws}>{ws}</option>)}
                              </select>
                              <input type="number" step={0.5} value={win.pos} onChange={(e) => handleUpdateOpening(selectedRoom, "windows", wi, { pos: Number(e.target.value) })} className="col-span-4 rounded border border-white/12 bg-[#131B2A] text-white px-1.5 py-1 font-mono" aria-label="Window offset" />
                              <input type="number" step={0.5} value={win.w} onChange={(e) => handleUpdateOpening(selectedRoom, "windows", wi, { w: Number(e.target.value) })} className="col-span-3 rounded border border-white/12 bg-[#131B2A] text-white px-1.5 py-1 font-mono" aria-label="Window width" />
                              <button type="button" onClick={() => handleDeleteOpening(selectedRoom, "windows", wi)} className="col-span-2 flex justify-center text-slate-400 hover:text-amber-400 cursor-pointer" aria-label="Delete window">
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {inspectorTab === "plot" && (
                  <div className="space-y-3.5">
                    <div className="rounded-xl border border-white/10 bg-[#131B2A] p-2.5 flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                        Storeys ({scene.floors.length} / 3)
                      </span>
                      <div className="flex gap-2">
                        <button id="btn-add-floor" type="button" onClick={handleAddFloor} disabled={scene.floors.length >= 3} className="text-[11px] font-semibold text-teal-300 disabled:opacity-40 cursor-pointer">
                          + Floor
                        </button>
                        {scene.floors.length > 1 && (
                          <button type="button" onClick={handleRemoveTopFloor} className="text-[11px] text-amber-400 cursor-pointer">
                            − Top
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                        Plot Size (ft)
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <input type="number" min={15} max={80} value={plotDraftW} onChange={(e) => setPlotDraftW(Number(e.target.value))} className="rounded-lg border border-white/12 bg-[#131B2A] text-white px-2.5 py-1.5 font-mono text-sm" aria-label="Plot width" />
                        <input type="number" min={20} max={100} value={plotDraftD} onChange={(e) => setPlotDraftD(Number(e.target.value))} className="rounded-lg border border-white/12 bg-[#131B2A] text-white px-2.5 py-1.5 font-mono text-sm" aria-label="Plot depth" />
                      </div>
                      <button type="button" onClick={handleScalePlot} className="w-full rounded-lg border border-white/15 bg-white/6 hover:bg-white/12 text-white py-1.5 text-xs font-medium cursor-pointer">
                        Fit Rooms to {plotDraftW}×{plotDraftD} ft
                      </button>
                    </div>

                    <div>
                      <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400 mb-1.5">
                        Road Facing
                      </span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {FACINGS.map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => commitScene({ ...scene, plot: { ...scene.plot, facing: f } })}
                            className={`py-1.5 rounded-lg border text-xs font-mono font-semibold cursor-pointer ${
                              scene.plot.facing === f
                                ? "bg-teal-400 text-slate-950 border-teal-300"
                                : "bg-[#131B2A] text-slate-300 border-white/10"
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400 mb-1.5">
                        Exterior Colour
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {Object.values(FRONT_PALETTES).map((pal) => (
                          <button
                            key={pal.id}
                            type="button"
                            onClick={() => commitScene({ ...scene, style: { ...scene.style, frontColour: pal.id } })}
                            className={`flex items-center gap-2 rounded-lg p-2 border text-left cursor-pointer ${
                              scene.style.frontColour === pal.id
                                ? "border-teal-400 bg-teal-400/12 text-white"
                                : "border-white/10 bg-[#131B2A] text-slate-300"
                            }`}
                          >
                            <span className="w-4 h-4 rounded-full border border-white/25 shrink-0" style={{ backgroundColor: pal.swatch }} />
                            <span className="text-[11px] font-medium truncate">{pal.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Simple Overall Cost & BOQ Launcher (NO city-wise rates) */}
                    <div className="border-t border-white/10 pt-3 space-y-2">
                      <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                        Simple Cost Estimate
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(Object.keys(COST_TIERS) as CostTier[]).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => commitScene({ ...scene, estimate: { tier: t, ratePerSqft: COST_TIERS[t].ratePerSqft } })}
                            className={`py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer ${
                              scene.estimate.tier === t
                                ? "bg-teal-400 text-slate-950 border-teal-300 font-semibold"
                                : "bg-[#131B2A] text-slate-300 border-white/10"
                            }`}
                          >
                            {COST_TIERS[t].label}
                          </button>
                        ))}
                      </div>
                      <div className="rounded-xl bg-[#131B2A] border border-white/10 p-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {boqSummary.metrics.totalBuiltUpSqft} sf · ~₹{boqSummary.impliedRatePerSqft}/sf
                          </div>
                          <div className="font-display text-lg font-bold tabular-nums text-white">
                            {formatLakhs(boqSummary.lowInr)} – {formatLakhs(boqSummary.highInr)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReportOpen(true)}
                          className="rounded-lg cta-glow text-slate-950 px-2.5 py-1.5 text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          Edit BOQ
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {inspectorTab === "checks" && (
                  <div className="space-y-3.5">
                    <div className="space-y-2">
                      <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                        Live Scene Validator
                      </span>
                      {issues.length === 0 ? (
                        <div className="flex items-center gap-2 rounded-xl bg-teal-400/12 border border-teal-400/30 p-3 text-xs text-teal-200 font-medium">
                          <ShieldCheck className="w-4 h-4 shrink-0" />
                          <span>All clear — no overlaps across {scene.floors.length} floor(s).</span>
                        </div>
                      ) : (
                        issues.map((issue, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              if (issue.floorIndex !== undefined) setActiveFloorIdx(issue.floorIndex);
                              if (issue.roomId) {
                                setSelectedRoomId(issue.roomId);
                                setInspectorTab("room");
                              }
                            }}
                            className={`w-full text-left flex items-start gap-2 rounded-xl p-2.5 text-xs border cursor-pointer ${
                              issue.level === "error"
                                ? "bg-amber-500/15 border-amber-400/40 text-amber-200"
                                : "bg-amber-500/15 border-amber-400/40 text-amber-200"
                            }`}
                          >
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{issue.message}</span>
                          </button>
                        ))
                      )}
                    </div>

                    <div className="border-t border-white/10 pt-3 space-y-2">
                      <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-slate-400">
                        Export / Import Project JSON
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button type="button" onClick={handleExportJson} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/6 hover:bg-white/12 text-white py-2 text-xs font-medium cursor-pointer">
                          <Download className="w-3.5 h-3.5" />
                          <span>Export</span>
                        </button>
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/6 hover:bg-white/12 text-white py-2 text-xs font-medium cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>Import</span>
                        </button>
                        <input ref={fileInputRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImportJson} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 border-t border-white/10 px-3 py-1.5 text-[10px] text-slate-500 bg-[#0E1522]">
              Autosaved locally · Drag handles to resize · Estimates only.
            </div>
          </aside>

          {/* MOBILE VIEW MODE EXTRAS */}
          <section
            aria-label="Quick Studio Controls"
            className={`${
              studioMode === "view" ? "flex" : "hidden"
            } lg:hidden col-span-2 row-start-4 flex-col gap-3 p-3 bg-[var(--bg)]`}
          >
            <div className="glass-panel rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="uppercase tracking-wider text-slate-400">Build Stage</span>
                <span className="text-white font-semibold">
                  {scene.plot.w}×{scene.plot.d} ft · {scene.floors.length}F · {builtUpSqft.toLocaleString("en-IN")} sf
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={0.1}
                value={stageProgress}
                onChange={(e) => setStageProgress(Number(e.target.value))}
                className="w-full studio-range"
                aria-label="3D build stage"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1">
                  {scene.floors.map((fl, fi) => (
                    <button
                      key={fl.level}
                      type="button"
                      onClick={() => {
                        setActiveFloorIdx(fi);
                        setSelectedRoomId(fl.rooms[0]?.id ?? null);
                      }}
                      className={`px-2 py-1 rounded-md text-[10px] font-mono font-semibold border cursor-pointer ${
                        safeFloorIdx === fi
                          ? "bg-teal-400 text-slate-950 border-teal-300"
                          : "bg-white/5 border-white/10 text-slate-300"
                      }`}
                    >
                      F{fl.level}
                    </button>
                  ))}
                  {scene.floors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPeelUpperFloors((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono border cursor-pointer ${
                        peelUpperFloors
                          ? "bg-indigo-500 text-white border-indigo-400"
                          : "bg-white/5 border-white/10 text-slate-300"
                      }`}
                    >
                      <Layers className="w-3 h-3" />
                      <span>Peel</span>
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setStudioMode("edit")}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-400/15 border border-teal-400/35 text-teal-200 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                >
                  <PencilRuler className="w-3 h-3" />
                  <span>Edit 2D</span>
                </button>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Simple Estimate ({COST_TIERS[scene.estimate.tier].label})
                </div>
                <div className="font-display text-lg font-bold tabular-nums text-white">
                  {formatLakhs(boqSummary.lowInr)} – {formatLakhs(boqSummary.highInr)}
                </div>
                <div className="font-mono text-[10px] text-slate-400">
                  ~₹{boqSummary.impliedRatePerSqft}/sf · Indicative only
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="shrink-0 rounded-lg cta-glow text-slate-950 px-3 py-2 text-xs font-bold cursor-pointer"
              >
                BOQ / PDF
              </button>
            </div>
          </section>
        </main>
      </div>

      {/* Mobile Compact Bottom Icon Bar (never hides 3D, Chat, or Voice!) */}
      <nav
        aria-label="Mobile Studio shortcuts"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#070A0F]/95 border-t border-white/12 backdrop-blur-xl grid grid-cols-6 px-1"
      >
        <Link href="/" className="flex flex-col items-center justify-center gap-0.5 text-[9px] text-slate-400 hover:text-white">
          <Home className="w-4 h-4" />
          <span>Home</span>
        </Link>
        <button type="button" onClick={() => setStudioMode("edit")} className={`flex flex-col items-center justify-center gap-0.5 text-[9px] cursor-pointer ${studioMode === "edit" ? "text-teal-300 font-semibold" : "text-slate-400"}`}>
          <PencilRuler className="w-4 h-4" />
          <span>2D</span>
        </button>
        <button type="button" onClick={() => setStudioMode("view")} className={`flex flex-col items-center justify-center gap-0.5 text-[9px] cursor-pointer ${studioMode === "view" ? "text-teal-300 font-semibold" : "text-slate-400"}`}>
          <Box className="w-4 h-4" />
          <span>3D</span>
        </button>
        <button type="button" onClick={() => setUploadOpen(true)} className="flex flex-col items-center justify-center gap-0.5 text-[9px] text-slate-400 hover:text-white cursor-pointer">
          <Upload className="w-4 h-4" />
          <span>Trace</span>
        </button>
        <button type="button" onClick={() => setReportOpen(true)} className="flex flex-col items-center justify-center gap-0.5 text-[9px] text-slate-400 hover:text-white cursor-pointer">
          <FileText className="w-4 h-4" />
          <span>BOQ</span>
        </button>
        <button type="button" onClick={() => setHelpOpen(true)} className="flex flex-col items-center justify-center gap-0.5 text-[9px] text-slate-400 hover:text-white cursor-pointer">
          <HelpCircle className="w-4 h-4" />
          <span>Help</span>
        </button>
      </nav>

      {/* Enlarged 3D snapshot modal */}
      <ChatZoomModal
        chat={chat}
        onOpen3D={() => {
          setStudioMode("view");
          setCameraResetKey((k) => k + 1);
        }}
      />

      {/* Dark Saved Projects Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex justify-end" onClick={() => setDrawerOpen(false)}>
          <div className="w-full max-w-sm bg-[#0D131F] text-slate-100 h-full shadow-2xl flex flex-col border-l border-white/12" onClick={(e) => e.stopPropagation()}>
            <div className="h-14 px-4 bg-[#070A0F] border-b border-white/10 text-white flex items-center justify-between">
              <span className="font-display text-base font-semibold tracking-tight">Saved Projects</span>
              <button type="button" onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer" aria-label="Close drawer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 border-b border-white/10 flex gap-2 bg-[#0A0F18]">
              <input id="save-project-name" type="text" placeholder={`Project name (${scene.plot.w}×${scene.plot.d})`} value={saveName} onChange={(e) => setSaveName(e.target.value)} className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#131B2A] text-white placeholder:text-slate-500 px-3 py-2 text-sm outline-none focus:border-teal-400" />
              <button id="btn-save-project" type="button" onClick={() => { setSavedDesigns(saveNamedDesign(saveName, scene)); setSaveName(""); setToast("Saved new project locally."); }} className="inline-flex items-center gap-1.5 rounded-lg cta-glow text-slate-950 px-3.5 py-2 text-xs font-bold cursor-pointer shrink-0">
                <Save className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {savedDesigns.length === 0 ? (
                <p className="text-xs text-slate-400">
                  No projects saved yet. Stored privately inside this browser&apos;s localStorage.
                </p>
              ) : (
                savedDesigns.map((d) => (
                  <div key={d.id} className="rounded-xl border border-white/10 bg-[#131B2A] p-3 space-y-2">
                    {renamingId === d.id ? (
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          className="flex-1 rounded border border-white/20 bg-[#070A0F] text-white px-2 py-1 text-xs"
                          aria-label="Rename project"
                        />
                        <button type="button" onClick={() => { setSavedDesigns(renameSavedDesign(d.id, renameDraft)); setRenamingId(null); setToast("Renamed project."); }} className="rounded bg-teal-400 text-slate-950 font-semibold px-2 py-1 text-[10px] cursor-pointer">
                          OK
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          commitScene(cloneScene(d.scene));
                          setActiveFloorIdx(0);
                          setPlotDraftW(d.scene.plot.w);
                          setPlotDraftD(d.scene.plot.d);
                          setDrawerOpen(false);
                          setCameraResetKey((k) => k + 1);
                          setToast(`Loaded "${d.name}".`);
                        }}
                        className="text-left w-full cursor-pointer"
                      >
                        <div className="text-sm font-semibold text-white truncate">{d.name}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {d.scene.plot.w}×{d.scene.plot.d} ft · {d.scene.floors.length}F · {getBuiltUpAreaSqft(d.scene)} sf
                        </div>
                        <div className="text-[10px] text-slate-500">
                          Updated {new Date(d.updatedAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                        </div>
                      </button>
                    )}

                    <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px]">
                      <button type="button" onClick={() => { setSavedDesigns(overwriteSavedDesign(d.id, scene)); setToast(`Updated "${d.name}".`); }} className="text-teal-300 font-medium hover:underline cursor-pointer">
                        Overwrite w/ current
                      </button>
                      <div className="flex items-center gap-2 text-slate-400">
                        <button type="button" onClick={() => { setRenamingId(d.id); setRenameDraft(d.name); }} title="Rename" aria-label={`Rename ${d.name}`} className="hover:text-white cursor-pointer">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => { setSavedDesigns(duplicateSavedDesign(d.id)); setToast(`Duplicated "${d.name}".`); }} title="Duplicate" aria-label={`Duplicate ${d.name}`} className="hover:text-white cursor-pointer">
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => { setSavedDesigns(deleteNamedDesign(d.id)); setToast(`Deleted "${d.name}".`); }} title="Delete" aria-label={`Delete ${d.name}`} className="hover:text-amber-400 cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Dark Help & English Commands Modal */}
      {helpOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setHelpOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-[#0D131F] border border-white/15 shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="h-12 px-4 bg-[#070A0F] border-b border-white/10 flex items-center justify-between">
              <span className="font-display text-sm font-semibold text-white">Quick Guide &amp; English Commands</span>
              <button type="button" onClick={() => setHelpOpen(false)} className="p-1 text-slate-400 hover:text-white cursor-pointer" aria-label="Close help">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs text-slate-300 leading-relaxed">
              <div>
                <div className="font-mono text-[10px] uppercase text-teal-400 mb-1.5">Try typing or speaking</div>
                <ul className="space-y-1 font-mono text-[11px] text-slate-200">
                  <li>• &quot;make the kitchen 2 feet bigger&quot;</li>
                  <li>• &quot;make the bedroom 12x10&quot;</li>
                  <li>• &quot;add a bathroom&quot;</li>
                  <li>• &quot;put the main door on the east side&quot;</li>
                  <li>• &quot;Jaipur sand colour&quot; / &quot;show the house&quot;</li>
                  <li>• &quot;ek aur floor add karo&quot; / &quot;what is the cost?&quot;</li>
                </ul>
              </div>
              <div className="border-t border-white/10 pt-3">
                <div className="font-mono text-[10px] uppercase text-indigo-300 mb-1">2D CAD &amp; Shortcuts</div>
                <p>Drag rooms to move, drag corner/edge handles to resize (0.5 ft snap), slide doors/windows on walls. <span className="font-mono text-white">Ctrl+Z</span> / <span className="font-mono text-white">Ctrl+Shift+Z</span> to Undo/Redo.</p>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 p-2.5 text-[11px] text-slate-400">
                100% free (₹0) offline rules &amp; local storage. All costs/BOQ are indicative estimates only — not structural or municipal drawings.
              </div>
            </div>
          </div>
        </div>
      )}

      <PlanUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        scene={scene}
        initialImageUrl={pendingTraceImg}
        onApplyParsedRooms={handleApplyParsedPlan}
      />

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        scene={scene}
        onChangeTier={(t) => commitScene({ ...scene, estimate: { tier: t, ratePerSqft: COST_TIERS[t].ratePerSqft } })}
      />

      {toast && (
        <div role="status" className="fixed bottom-16 lg:bottom-4 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 rounded-full bg-[#0E1522] text-white px-4 py-2 text-xs font-medium shadow-2xl border border-teal-400/35">
          <Check className="w-3.5 h-3.5 text-teal-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
