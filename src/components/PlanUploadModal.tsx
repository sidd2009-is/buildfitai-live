"use client";

import React, { useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Plus, Ruler, ScanLine, Trash2, Upload, X } from "lucide-react";
import {
  createSampleScanDataUrl,
  downscalePlanImage,
  draftBoxesToRooms,
  type DraftRoomBox,
} from "@/lib/planParser";
import { detectWallLinesAssist, type DetectedGuideLines } from "@/lib/planDetect";
import type { RoomType, SceneJSON } from "@/lib/scene";

const TYPES: RoomType[] = [
  "living",
  "dining",
  "kitchen",
  "bedroom",
  "bathroom",
  "pooja",
  "stair",
  "sitout",
  "balcony",
  "parking",
];

interface PlanUploadModalProps {
  open: boolean;
  onClose: () => void;
  scene: SceneJSON;
  initialImageUrl?: string | null;
  onApplyParsedRooms: (plotW: number, plotD: number, rooms: ReturnType<typeof draftBoxesToRooms>) => void;
}

function snapHalf(v: number): number {
  return Math.round(v * 2) / 2;
}

export function PlanUploadModal({
  open,
  onClose,
  scene,
  initialImageUrl,
  onApplyParsedRooms,
}: PlanUploadModalProps) {
  const [imageUrl, setImageUrl] = useState<string>(initialImageUrl ?? "");
  const [prevInitUrl, setPrevInitUrl] = useState<string | null | undefined>(initialImageUrl);
  if (initialImageUrl && initialImageUrl !== prevInitUrl) {
    setPrevInitUrl(initialImageUrl);
    setImageUrl(initialImageUrl);
  }
  const [plotW, setPlotW] = useState<number>(scene.plot.w);
  const [plotD, setPlotD] = useState<number>(scene.plot.d);
  const [imgOpacity, setImgOpacity] = useState<number>(0.65);
  const [guides, setGuides] = useState<DetectedGuideLines | null>(null);
  const [assistNote, setAssistNote] = useState<string>("");
  const [scanning, setScanning] = useState(false);

  // Interactive 2-point scale calibration
  const [calibrating, setCalibrating] = useState(false);
  const [calPts, setCalPts] = useState<{ nx: number; ny: number }[]>([]);
  const [calDistFt, setCalDistFt] = useState<number>(30);

  // Traced room boxes stored in real plot feet (SW origin)
  const [boxes, setBoxes] = useState<DraftRoomBox[]>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    idx: number;
    mode: "move" | "resize";
    startX: number;
    startY: number;
    orig: DraftRoomBox;
  } | null>(null);

  const overlapCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.d, b.y + b.d) - Math.max(a.y, b.y);
        if (ox > 0.05 && oy > 0.05) count++;
      }
    }
    return count;
  }, [boxes]);

  if (!open) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const scaled = await downscalePlanImage(file);
      setImageUrl(scaled);
      setGuides(null);
      setCalPts([]);
      setAssistNote("Image loaded locally (never uploaded to any server). Calibrate scale, then trace or run line-assist.");
    } catch {
      setAssistNote("Could not read that image. Try a JPG/PNG floor plan photo.");
    }
  };

  const handleUseDemoScan = () => {
    setImageUrl(createSampleScanDataUrl());
    setPlotW(30);
    setPlotD(40);
    setGuides(null);
    setCalPts([]);
    setBoxes([
      { id: "tr_bed1", label: "Bedroom 1", type: "bedroom", x: 3, y: 23, w: 12, d: 13 },
      { id: "tr_bed2", label: "Bedroom 2", type: "bedroom", x: 15, y: 23, w: 12, d: 13 },
      { id: "tr_bath", label: "Bath", type: "bathroom", x: 3, y: 14, w: 8, d: 9 },
      { id: "tr_living", label: "Living Hall", type: "living", x: 11, y: 14, w: 16, d: 9 },
      { id: "tr_kitchen", label: "Kitchen", type: "kitchen", x: 3, y: 4, w: 12, d: 10 },
      { id: "tr_dining", label: "Dining", type: "dining", x: 15, y: 4, w: 12, d: 10 },
    ]);
    setAssistNote("Sample plan loaded with 6 aligned overlay boxes. Drag/resize any box directly over the image, or run line-assist.");
  };

  const handleDetectLines = async () => {
    if (!imageUrl) return;
    setScanning(true);
    const result = await detectWallLinesAssist(imageUrl);
    setGuides(result);
    setAssistNote(result.note);
    setScanning(false);
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!calibrating || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setCalPts((prev) => (prev.length >= 2 ? [{ nx, ny }] : [...prev, { nx, ny }]));
  };

  const applyTwoPointCalibration = () => {
    if (calPts.length !== 2 || calDistFt <= 2) return;
    const dx = Math.abs(calPts[1].nx - calPts[0].nx);
    const dy = Math.abs(calPts[1].ny - calPts[0].ny);
    if (dx >= dy && dx > 0.05) {
      setPlotW(Math.max(15, Math.min(80, Math.round(calDistFt / dx))));
    } else if (dy > 0.05) {
      setPlotD(Math.max(20, Math.min(100, Math.round(calDistFt / dy))));
    }
    setCalibrating(false);
    setCalPts([]);
    setAssistNote(`Scale updated from 2-point reference (${calDistFt} ft). Verify plot W×D before applying.`);
  };

  const startBoxDrag = (e: React.PointerEvent, idx: number, mode: "move" | "resize") => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      idx,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      orig: { ...boxes[idx] },
    };
  };

  const onStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const el = stageRef.current;
    if (!drag || !el) return;
    const rect = el.getBoundingClientRect();
    const dxFt = ((e.clientX - drag.startX) / rect.width) * plotW;
    const dyFt = -((e.clientY - drag.startY) / rect.height) * plotD;

    setBoxes((prev) =>
      prev.map((b, i) => {
        if (i !== drag.idx) return b;
        if (drag.mode === "move") {
          const x = Math.max(0, Math.min(plotW - b.w, snapHalf(drag.orig.x + dxFt)));
          const y = Math.max(0, Math.min(plotD - b.d, snapHalf(drag.orig.y + dyFt)));
          return { ...b, x, y };
        }
        const w = Math.max(3, Math.min(plotW - b.x, snapHalf(drag.orig.w + dxFt)));
        const d = Math.max(3, Math.min(plotD - b.y, snapHalf(drag.orig.d - dyFt)));
        const y = Math.max(0, Math.min(drag.orig.y + drag.orig.d - 3, snapHalf(drag.orig.y + dyFt)));
        return { ...b, w, d, y };
      })
    );
  };

  const updateBox = (idx: number, patch: Partial<DraftRoomBox>) => {
    setBoxes((prev) => prev.map((b, i) => (i === idx ? { ...b, ...patch } : b)));
  };

  const addTraceBox = () => {
    setBoxes((prev) => [
      ...prev,
      {
        id: `trace_${Date.now().toString().slice(-4)}_${prev.length}`,
        label: `Room ${prev.length + 1}`,
        type: "bedroom",
        x: 2,
        y: 2,
        w: Math.min(10, Math.max(6, Math.round(plotW * 0.3))),
        d: Math.min(10, Math.max(6, Math.round(plotD * 0.25))),
      },
    ]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5">
      <div className="w-full max-w-5xl max-h-[94vh] rounded-2xl bg-[#0D131F] text-slate-100 border border-white/15 shadow-2xl flex flex-col overflow-hidden">
        <div className="h-14 px-5 bg-[#070A0F] border-b border-white/10 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-teal-400 shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-semibold tracking-tight truncate">Trace Plan Image &amp; Convert to 2D/3D</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer" aria-label="Close plan upload modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/12 border border-amber-400/30 p-3 text-xs text-amber-100 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <p>
              <strong>Honest disclosure — Manual tracing + pixel line-assist (NOT AI):</strong>{" "}
              Your image stays 100% in your browser (never uploaded). Mark scale, optionally run
              client-side dark-line detection as guides, then drag/resize room boxes directly over
              your plan image before converting.
            </p>
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg cta-glow text-slate-950 px-3 py-1.5 text-xs font-bold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Plan Image</span>
              <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
            </label>
            <button id="btn-demo-plan-scan" type="button" onClick={handleUseDemoScan} className="rounded-lg border border-white/15 bg-white/8 text-slate-100 px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-white/15">
              Load Sample Scan
            </button>
            <button
              id="btn-detect-rooms"
              type="button"
              disabled={!imageUrl || scanning}
              onClick={() => void handleDetectLines()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/6 text-slate-100 px-3 py-1.5 text-xs font-medium disabled:opacity-40 cursor-pointer hover:bg-white/12"
            >
              <ScanLine className="w-3.5 h-3.5 text-teal-400" />
              <span>{scanning ? "Scanning..." : "Assist: Detect Dark Lines"}</span>
            </button>
            <button
              type="button"
              disabled={!imageUrl}
              onClick={() => {
                setCalibrating((v) => !v);
                setCalPts([]);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-40 cursor-pointer ${
                calibrating ? "bg-teal-400 text-slate-950 border-teal-300 font-semibold" : "border-white/15 bg-white/6 text-slate-100 hover:bg-white/12"
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>{calibrating ? "Click 2 Points on Image" : "2-Point Scale"}</span>
            </button>
            <button type="button" onClick={addTraceBox} className="inline-flex items-center gap-1 rounded-lg bg-teal-400/15 border border-teal-400/35 text-teal-200 hover:bg-teal-400 hover:text-slate-950 px-3 py-1.5 text-xs font-medium cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              <span>Add Room Box</span>
            </button>
          </div>

          {assistNote && (
            <p className="text-xs rounded-lg px-3 py-2 bg-[#070A0F] border border-white/10 text-slate-300">
              {assistNote}
            </p>
          )}

          {calibrating && calPts.length === 2 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#070A0F] border border-teal-400 px-3 py-2 text-xs text-slate-200">
              <span>Known real distance between the 2 marked points:</span>
              <input type="number" min={3} max={100} value={calDistFt} onChange={(e) => setCalDistFt(Number(e.target.value))} className="w-16 rounded border border-white/20 bg-[#131B2A] text-white px-2 py-1 font-mono" />
              <span>ft</span>
              <button type="button" onClick={applyTwoPointCalibration} className="rounded bg-teal-400 text-slate-950 px-2.5 py-1 font-semibold cursor-pointer">
                Apply Scale
              </button>
            </div>
          )}

          <div className="grid lg:grid-cols-12 gap-4 items-start">
            {/* Interactive Image + Overlay Trace Canvas */}
            <div className="lg:col-span-6 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>
                  Plot:
                  <input type="number" min={15} max={80} value={plotW} onChange={(e) => setPlotW(Math.max(15, Number(e.target.value)))} className="w-12 mx-1 rounded border border-white/15 bg-[#070A0F] text-white px-1 py-0.5 text-center" />×
                  <input type="number" min={20} max={100} value={plotD} onChange={(e) => setPlotD(Math.max(20, Number(e.target.value)))} className="w-12 mx-1 rounded border border-white/15 bg-[#070A0F] text-white px-1 py-0.5 text-center" /> ft
                </span>
                <label className="inline-flex items-center gap-1.5">
                  <span>Img</span>
                  <input type="range" min={0.15} max={1} step={0.05} value={imgOpacity} onChange={(e) => setImgOpacity(Number(e.target.value))} className="w-16 studio-range" />
                </label>
              </div>

              <div
                ref={stageRef}
                onClick={handleStageClick}
                onPointerMove={onStagePointerMove}
                onPointerUp={() => { dragRef.current = null; }}
                onPointerCancel={() => { dragRef.current = null; }}
                className={`relative w-full overflow-hidden rounded-xl border border-[var(--line-strong)] bg-white select-none ${calibrating ? "cursor-crosshair" : ""}`}
                style={{ aspectRatio: `${plotW} / ${plotD}`, maxHeight: "460px" }}
              >
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl}
                    alt="Uploaded floor plan tracing underlay"
                    className="absolute inset-0 w-full h-full object-fill pointer-events-none"
                    style={{ opacity: imgOpacity }}
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-[var(--ink-subtle)] px-6 text-center">
                    Upload a floor plan photo or click <strong>Load Sample Scan</strong> to trace rooms over it.
                  </div>
                )}

                {/* Detected pixel dark-line guides */}
                {guides && (
                  <div className="absolute inset-0 pointer-events-none">
                    {guides.vLines.map((vx, i) => (
                      <div key={`v-${i}`} className="absolute top-0 bottom-0 border-l border-dashed border-sky-500/80" style={{ left: `${vx * 100}%` }} />
                    ))}
                    {guides.hLines.map((hy, i) => (
                      <div key={`h-${i}`} className="absolute left-0 right-0 border-t border-dashed border-sky-500/80" style={{ top: `${hy * 100}%` }} />
                    ))}
                  </div>
                )}

                {/* 2-point calibration line */}
                {calPts.length > 0 && (
                  <svg className="absolute inset-0 w-full h-full pointer-events-none">
                    {calPts.map((p, i) => (
                      <circle key={i} cx={`${p.nx * 100}%`} cy={`${p.ny * 100}%`} r="5" fill="#0F766E" stroke="#FFFFFF" strokeWidth="2" />
                    ))}
                    {calPts.length === 2 && (
                      <line x1={`${calPts[0].nx * 100}%`} y1={`${calPts[0].ny * 100}%`} x2={`${calPts[1].nx * 100}%`} y2={`${calPts[1].ny * 100}%`} stroke="#0F766E" strokeWidth="2.5" strokeDasharray="4 3" />
                    )}
                  </svg>
                )}

                {/* Draggable + resizable room trace overlay boxes */}
                {boxes.map((b, idx) => {
                  const leftPct = (b.x / plotW) * 100;
                  const topPct = ((plotD - b.y - b.d) / plotD) * 100;
                  const wPct = (b.w / plotW) * 100;
                  const hPct = (b.d / plotD) * 100;
                  return (
                    <div
                      key={b.id}
                      onPointerDown={(e) => startBoxDrag(e, idx, "move")}
                      style={{ left: `${leftPct}%`, top: `${topPct}%`, width: `${wPct}%`, height: `${hPct}%` }}
                      className="absolute border-2 border-[var(--accent)] bg-[var(--accent)]/18 rounded-xs cursor-grab active:cursor-grabbing flex flex-col items-center justify-center text-center overflow-hidden"
                    >
                      <span className="text-[10px] font-semibold leading-tight text-[var(--ink)] bg-white/85 px-1 rounded pointer-events-none">
                        {b.label}
                      </span>
                      <span className="text-[9px] font-mono text-[var(--ink)] bg-white/85 px-1 rounded mt-0.5 pointer-events-none">
                        {b.w}&apos;×{b.d}&apos;
                      </span>
                      {/* SE resize handle */}
                      <div
                        onPointerDown={(e) => startBoxDrag(e, idx, "resize")}
                        className="absolute right-0 bottom-0 w-3.5 h-3.5 bg-[var(--accent)] border border-white cursor-nwse-resize"
                        title="Drag to resize room box"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Editable Room List */}
            <div className="lg:col-span-6 space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--ink-subtle)]">
                <span>Traced Rooms ({boxes.length})</span>
                <span className={overlapCount > 0 ? "text-red-600" : "text-[var(--sage)]"}>
                  {overlapCount} overlap(s)
                </span>
              </div>

              {boxes.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#070A0F] p-6 text-center text-xs text-slate-400">
                  Click <strong className="text-white">Add Room Box</strong> to trace rooms over your uploaded plan, or click <strong className="text-white">Load Sample Scan</strong> to test immediately.
                </div>
              ) : (
                boxes.map((b, idx) => (
                  <div key={b.id} className="rounded-xl border border-white/10 bg-[#070A0F] p-2.5 text-xs space-y-2">
                    <div className="flex items-center gap-2">
                      <input type="text" value={b.label} onChange={(e) => updateBox(idx, { label: e.target.value })} className="flex-1 min-w-0 rounded-md border border-white/15 bg-[#131B2A] text-white px-2 py-1 font-medium" aria-label="Room name" />
                      <select value={b.type} onChange={(e) => updateBox(idx, { type: e.target.value as RoomType })} className="w-28 shrink-0 rounded-md border border-white/15 bg-[#131B2A] text-white px-1.5 py-1 capitalize" aria-label="Room type">
                        {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                      <button type="button" onClick={() => setBoxes((prev) => prev.filter((_, i) => i !== idx))} className="p-1 text-slate-400 hover:text-red-400 cursor-pointer shrink-0" aria-label="Remove traced room">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {([
                        { key: "x", label: "X (ft)", min: 0 },
                        { key: "y", label: "Y (ft)", min: 0 },
                        { key: "w", label: "W (ft)", min: 3 },
                        { key: "d", label: "D (ft)", min: 3 },
                      ] as const).map((col) => (
                        <label key={col.key} className="block">
                          <span className="block font-mono text-[9px] uppercase text-slate-400 mb-0.5">{col.label}</span>
                          <input type="number" step={0.5} min={col.min} value={b[col.key]} onChange={(e) => updateBox(idx, { [col.key]: Math.max(col.min, Number(e.target.value)) })} className="w-full rounded-md border border-white/15 bg-[#131B2A] text-white px-2 py-1 font-mono text-[11px] tabular-nums" />
                        </label>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-white/10 bg-[#070A0F] flex items-center justify-end gap-2 shrink-0">
          <button type="button" onClick={onClose} className="rounded-lg border border-white/15 text-slate-200 hover:bg-white/10 px-4 py-2 text-xs font-medium cursor-pointer">
            Cancel
          </button>
          <button
            id="btn-apply-corrected-plan"
            type="button"
            disabled={boxes.length === 0}
            onClick={() => {
              onApplyParsedRooms(plotW, plotD, draftBoxesToRooms(boxes));
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg cta-glow text-slate-950 px-4 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Convert Traced Plan to 2D/3D</span>
          </button>
        </div>
      </div>
    </div>
  );
}
