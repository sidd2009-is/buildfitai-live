"use client";

import React, { useMemo, useRef, useState } from "react";
import { Download, Printer, RotateCcw, Share2, X } from "lucide-react";
import type { CostTier, SceneJSON } from "@/lib/scene";
import { COST_TIERS, formatLakhs } from "@/lib/cost";
import { computeItemisedBoq, type BoqItemKey } from "@/lib/boq";
import { downloadPlanPng } from "@/lib/pngExport";
import { FloorPlan2D, formatFtIn } from "./FloorPlan2D";

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  scene: SceneJSON;
  onChangeTier?: (tier: CostTier) => void;
}

export function ReportModal({ open, onClose, scene, onChangeTier }: ReportModalProps) {
  const [rateOverrides, setRateOverrides] = useState<Partial<Record<BoqItemKey, number>>>({});
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const firstPlanSvgRef = useRef<SVGSVGElement | null>(null);

  const boq = useMemo(
    () => computeItemisedBoq(scene, scene.estimate.tier, rateOverrides),
    [scene, rateOverrides]
  );

  if (!open) return null;

  const currentUrl = typeof window !== "undefined" ? window.location.href : "";
  const waText = encodeURIComponent(
    `BuildFitAI Plan & BOQ Summary\n• Plot: ${scene.plot.w}×${scene.plot.d} ft (${scene.plot.facing}-facing)\n• Floors: ${scene.floors.length}\n• Built-up: ${boq.metrics.totalBuiltUpSqft.toLocaleString("en-IN")} sq ft\n• Indicative Total (${COST_TIERS[scene.estimate.tier].label}): ${formatLakhs(boq.lowInr)} – ${formatLakhs(boq.highInr)} (~₹${boq.impliedRatePerSqft}/sf)\n(Simple estimate only — not a quotation or approved plan.)\n${currentUrl}`
  );

  const handlePng = async () => {
    if (!firstPlanSvgRef.current) return;
    const ok = await downloadPlanPng(firstPlanSvgRef.current, scene, 0);
    setExportStatus(ok ? "Downloaded 2D plan PNG!" : "PNG export failed.");
    setTimeout(() => setExportStatus(null), 2200);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 print:static print:bg-white print:p-0">
      <div className="w-full max-w-5xl max-h-[94vh] rounded-2xl bg-white border border-white/15 shadow-2xl flex flex-col overflow-hidden print:max-h-none print:shadow-none print:border-0">
        {/* Dark Studio Toolbar (hidden when printing) */}
        <div className="print:hidden h-14 px-4 sm:px-5 bg-[#070A0F] border-b border-white/10 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-teal-400 shrink-0" />
            <span className="font-display text-base sm:text-lg font-semibold tracking-tight truncate">
              Plan Export &amp; Itemised BOQ
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              id="btn-report-download-png"
              type="button"
              onClick={() => void handlePng()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 hover:bg-white/20 text-white px-2.5 sm:px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">PNG Plan</span>
            </button>
            <a
              href={`https://wa.me/?text=${waText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg cta-glow text-slate-950 px-2.5 sm:px-3 py-1.5 text-xs font-bold"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
            <button
              id="btn-print-pdf"
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white text-slate-950 hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer" aria-label="Close report">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Crisp Light Printable Sheet (explicit slate/white colors so PDF print is always legible) */}
        <div id="printable-report" className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6 bg-white text-slate-900">
          {exportStatus && (
            <div className="print:hidden text-xs font-mono text-teal-800 bg-teal-50 border border-teal-200 px-3 py-1.5 rounded-lg inline-block">
              {exportStatus}
            </div>
          )}

          {/* Header Summary */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-teal-700 font-semibold">
                BuildFitAI · Plan &amp; BOQ Brief
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1 text-slate-900">
                {formatFtIn(scene.plot.w)} × {formatFtIn(scene.plot.d)} ({scene.plot.facing}-Facing)
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                {boq.metrics.floorCount} floor(s) · {boq.metrics.totalBuiltUpSqft.toLocaleString("en-IN")} sq ft built-up ({boq.metrics.enclosedSqft} sf enclosed, {boq.metrics.openSqft} sf open) · {boq.metrics.roomCount} rooms · {boq.metrics.doorCount}D / {boq.metrics.windowCount}W
              </p>
            </div>
            <div className="text-right">
              <div className="font-mono text-[10px] uppercase text-slate-500">
                Indicative BOQ Range (±10%)
              </div>
              <div id="report-boq-total" className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                {formatLakhs(boq.lowInr)} – {formatLakhs(boq.highInr)}
              </div>
              <div className="font-mono text-[11px] text-slate-600 tabular-nums">
                Implied ~₹{boq.impliedRatePerSqft.toLocaleString("en-IN")}/sq ft · {COST_TIERS[scene.estimate.tier].label}
              </div>
            </div>
          </div>

          {/* Finish Tier Toggle (NO city-wise rates) */}
          <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1.5">
              <span className="font-mono text-[10px] uppercase text-slate-500 mr-1">
                Finish Level:
              </span>
              {(["basic", "standard", "premium"] as CostTier[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    onChangeTier?.(t);
                    setRateOverrides({});
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-medium border cursor-pointer ${
                    scene.estimate.tier === t
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400"
                  }`}
                >
                  {COST_TIERS[t].label}
                </button>
              ))}
            </div>
            {Object.keys(rateOverrides).length > 0 && (
              <button
                type="button"
                onClick={() => setRateOverrides({})}
                className="inline-flex items-center gap-1 text-xs text-teal-700 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset edited unit rates</span>
              </button>
            )}
          </div>

          {/* 2D Floor Plan Snapshots (paper theme for clean PDF print) */}
          <div className={`grid gap-4 ${scene.floors.length > 1 ? "md:grid-cols-2" : "md:grid-cols-1 max-w-md"}`}>
            {scene.floors.map((fl, fi) => (
              <div key={fl.level} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500 mb-2">
                  {fl.label ?? `Floor ${fl.level}`} · {Math.round(fl.rooms.reduce((s, r) => s + r.w * r.d, 0))} sq ft
                </div>
                <FloorPlan2D
                  scene={scene}
                  variant="paper"
                  floorIndex={fi}
                  svgRefExternal={fi === 0 ? firstPlanSvgRef : undefined}
                />
              </div>
            ))}
          </div>

          {/* Room Area Schedule */}
          <div>
            <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-slate-500 mb-2">
              Room Area Schedule
            </h3>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left text-slate-800">
                <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Floor</th>
                    <th className="px-3 py-2">Room</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2 text-right">Dimensions</th>
                    <th className="px-3 py-2 text-right">Area (sf)</th>
                    <th className="px-3 py-2 text-right">D / W</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {scene.floors.flatMap((fl) =>
                    fl.rooms.map((r) => (
                      <tr key={`${fl.level}-${r.id}`}>
                        <td className="px-3 py-2 font-mono">F{fl.level}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{r.label}</td>
                        <td className="px-3 py-2 capitalize text-slate-600">{r.type}</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {formatFtIn(r.w)} × {formatFtIn(r.d)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {Math.round(r.w * r.d)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {r.doors.length} / {r.windows.length}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 11-Item Geometry-Driven Editable BOQ Table (NO city rates) */}
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-2">
              <h3 className="font-mono text-[11px] uppercase tracking-[0.12em] text-slate-500">
                Itemised BOQ (Computed From Plan Geometry · Editable Unit Rates)
              </h3>
              <span className="print:hidden text-[10px] text-slate-500">
                Edit any ₹ rate to recalculate live
              </span>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs text-left text-slate-800">
                <thead className="bg-slate-50 border-b border-slate-200 font-mono uppercase text-[10px] text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Basis</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Unit Rate (₹)</th>
                    <th className="px-3 py-2 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {boq.items.map((item) => (
                    <tr key={item.key}>
                      <td className="px-3 py-2 font-medium text-slate-900">{item.category}</td>
                      <td className="px-3 py-2 text-[11px] text-slate-500">{item.basis}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {item.quantity.toLocaleString("en-IN")} {item.unit}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          step={item.unit === "pcs" ? 0.5 : 1}
                          value={item.unitRate}
                          onChange={(e) =>
                            setRateOverrides((prev) => ({
                              ...prev,
                              [item.key]: Math.max(0, Number(e.target.value)),
                            }))
                          }
                          aria-label={`${item.category} unit rate`}
                          className="w-20 text-right rounded border border-slate-300 bg-slate-50 text-slate-900 px-1.5 py-0.5 font-mono text-xs tabular-nums print:border-0 print:bg-transparent"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-medium tabular-nums whitespace-nowrap text-slate-900">
                        ₹{item.amountInr.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100 font-semibold text-slate-900">
                    <td className="px-3 py-2.5" colSpan={4}>
                      Base Total (before ±10% range)
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      ₹{boq.totalInr.toLocaleString("en-IN")}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Transparent Assumptions */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-[11px] text-slate-600 space-y-1.5 leading-relaxed">
            <div className="font-mono text-[10px] uppercase font-semibold text-slate-900">
              Assumptions &amp; Honest Disclaimer
            </div>
            <ul className="list-disc pl-4 space-y-1">
              {boq.assumptions.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
