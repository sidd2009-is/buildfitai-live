"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Layers,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
} from "lucide-react";
import {
  BUILD_STAGES,
  FRONT_PALETTES,
  type SceneJSON,
} from "@/lib/scene";
import { FloorPlan2D } from "./FloorPlan2D";

const HouseScene3D = dynamic(() => import("./HouseScene3D"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#EAE4D8] text-[var(--ink-muted)]">
      <div className="w-8 h-8 rounded-full border-2 border-[var(--line-strong)] border-t-[var(--accent)] animate-spin" />
      <p className="mt-3 text-xs font-mono uppercase tracking-wider">
        Loading 3D build stage...
      </p>
    </div>
  ),
});

interface BuildStorySectionProps {
  scene: SceneJSON;
  onChangeColour: (colourId: string) => void;
  selectedRoomId: string | null;
  progress: number;
  onProgressChange: (next: number) => void;
  nightMode: boolean;
  onToggleNight: () => void;
}

export function BuildStorySection({
  scene,
  onChangeColour,
  selectedRoomId,
  progress,
  onProgressChange,
  nightMode,
  onToggleNight,
}: BuildStorySectionProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(progress);
  const [showBlueprint, setShowBlueprint] = useState(false);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const [cameraResetKey, setCameraResetKey] = useState(0);
  const reducedMotion = React.useSyncExternalStore(
    (callback) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", callback);
      return () => mq.removeEventListener("change", callback);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false
  );
  const rafRef = useRef<number | null>(null);
  const autoStartRef = useRef<{ time: number; startVal: number } | null>(null);
  const triggerRef = useRef<ScrollTrigger | null>(null);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  // GSAP ScrollTrigger scrubs progress 0..8 smoothly across the tall scroll track
  useEffect(() => {
    if (reducedMotion || !wrapperRef.current) return;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      triggerRef.current = ScrollTrigger.create({
        trigger: wrapperRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.35,
        onUpdate: (self) => {
          if (autoPlaying) return;
          const next = Number((self.progress * (BUILD_STAGES.length - 1)).toFixed(3));
          onProgressChange(next);
        },
      });
    }, wrapperRef);

    return () => {
      triggerRef.current = null;
      ctx.revert();
    };
  }, [reducedMotion, autoPlaying, onProgressChange]);

  // Smooth Auto-Play Reel mode (cycles 0 -> 8 in ~12s for quick demos & Reel capture)
  useEffect(() => {
    if (!autoPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      autoStartRef.current = null;
      return;
    }

    const durationMs = 12000;
    const maxStage = BUILD_STAGES.length - 1;
    const startVal = progressRef.current >= maxStage - 0.1 ? 0 : progressRef.current;

    const tick = (now: number) => {
      if (!autoStartRef.current) {
        autoStartRef.current = { time: now, startVal };
      }
      const elapsed = now - autoStartRef.current.time;
      const frac = elapsed / durationMs;
      const next = autoStartRef.current.startVal + frac * maxStage;

      if (next >= maxStage) {
        onProgressChange(maxStage);
        setAutoPlaying(false);
        return;
      }

      onProgressChange(next);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [autoPlaying, onProgressChange]);

  const jumpToStage = (stageIndex: number) => {
    setAutoPlaying(false);
    onProgressChange(stageIndex);
    setCameraResetKey((k) => k + 1);

    // Sync window scroll position with selected stage when ScrollTrigger is active
    if (triggerRef.current && !reducedMotion) {
      const st = triggerRef.current;
      const targetY =
        st.start + (stageIndex / (BUILD_STAGES.length - 1)) * (st.end - st.start);
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }
  };

  const activeIdx = Math.min(
    BUILD_STAGES.length - 1,
    Math.max(0, Math.round(progress))
  );
  const activeStage = BUILD_STAGES[activeIdx];
  const pct = (progress / (BUILD_STAGES.length - 1)) * 100;

  return (
    <section
      id="build-story"
      ref={wrapperRef}
      aria-label="Interactive 3D construction build story"
      className={reducedMotion ? "relative py-10" : "relative h-[440vh] md:h-[500vh]"}
    >
      <div
        className={
          reducedMotion
            ? "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
            : "sticky top-0 h-[100svh] w-full overflow-hidden flex flex-col"
        }
      >
        {/* Top thin progress bar for crisp scroll feedback */}
        {!reducedMotion && (
          <div className="absolute top-0 left-0 right-0 z-30 h-[3px] bg-black/10 pointer-events-none">
            <div
              className="h-full bg-[var(--accent)] transition-[width] duration-75"
              style={{ width: `${pct}%` }}
            />
          </div>
        )}

        <div
          className={
            reducedMotion
              ? "relative w-full h-[68svh] min-h-[460px] rounded-2xl overflow-hidden border border-[var(--line)] shadow-lg"
              : "relative flex-1 w-full h-full"
          }
        >
          {/* Full-bleed 3D React Three Fiber Canvas */}
          <HouseScene3D
            scene={scene}
            progress={progress}
            nightMode={nightMode}
            cameraResetKey={cameraResetKey}
            selectedRoomId={selectedRoomId}
          />

          {/* Optional live 2D Blueprint PiP overlay driven by same SceneJSON */}
          {showBlueprint && (
            <div className="absolute top-20 right-4 sm:right-6 z-20 w-44 sm:w-56 rounded-xl overflow-hidden border border-white/25 bg-[#173751]/95 shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/15">
                <span className="text-[10px] font-mono uppercase tracking-wider text-sky-100">
                  Live 2D Sync
                </span>
                <button
                  type="button"
                  onClick={() => setShowBlueprint(false)}
                  className="text-[10px] font-mono text-sky-200/80 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="p-2">
                <FloorPlan2D
                  scene={scene}
                  variant="blueprint"
                  selectedRoomId={selectedRoomId}
                />
              </div>
            </div>
          )}

          {/* Top-right compact viewer controls */}
          <div className="absolute top-16 sm:top-20 left-4 sm:left-6 z-20 flex flex-wrap items-center gap-2">
            <button
              id="btn-autoplay-reel"
              type="button"
              onClick={() => setAutoPlaying((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium bg-[var(--paper-elevated)]/92 text-[var(--ink)] border border-[var(--line)] shadow-sm backdrop-blur-md hover:bg-white transition cursor-pointer"
            >
              {autoPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Auto-Play</span>
                </>
              )}
            </button>

            <button
              id="btn-day-night"
              type="button"
              onClick={onToggleNight}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium bg-[var(--paper-elevated)]/92 text-[var(--ink)] border border-[var(--line)] shadow-sm backdrop-blur-md hover:bg-white transition cursor-pointer"
              aria-label={nightMode ? "Switch to daylight" : "Switch to dusk lighting"}
            >
              {nightMode ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span className="hidden sm:inline">Day</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                  <span className="hidden sm:inline">Dusk</span>
                </>
              )}
            </button>

            <button
              id="btn-toggle-2d-peek"
              type="button"
              onClick={() => setShowBlueprint((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium border shadow-sm backdrop-blur-md transition cursor-pointer ${
                showBlueprint
                  ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                  : "bg-[var(--paper-elevated)]/92 text-[var(--ink)] border-[var(--line)] hover:bg-white"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">2D Plan</span>
            </button>

            <button
              id="btn-reset-camera"
              type="button"
              onClick={() => setCameraResetKey((k) => k + 1)}
              className="inline-flex items-center justify-center rounded-full p-2 bg-[var(--paper-elevated)]/92 text-[var(--ink-muted)] border border-[var(--line)] shadow-sm backdrop-blur-md hover:text-[var(--ink)] hover:bg-white transition cursor-pointer"
              aria-label="Reset camera view"
              title="Reset camera angle"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Right-side compact colour swatches once paint stage approaches (hidden while 2D overlay is open) */}
          {progress >= 4.2 && !showBlueprint && (
            <div className="hidden sm:flex absolute right-6 top-1/2 -translate-y-1/2 z-20 flex-col gap-2.5 p-2 rounded-full bg-[var(--paper-elevated)]/90 border border-[var(--line)] shadow-md backdrop-blur-md">
              {Object.values(FRONT_PALETTES).map((pal) => {
                const active = scene.style.frontColour === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    title={pal.name}
                    aria-label={`Exterior paint: ${pal.name}`}
                    onClick={() => onChangeColour(pal.id)}
                    className={`w-6 h-6 rounded-full transition cursor-pointer border ${
                      active
                        ? "ring-2 ring-[var(--accent)] ring-offset-2 border-black/30 scale-105"
                        : "border-black/20 hover:scale-105"
                    }`}
                    style={{ backgroundColor: pal.swatch }}
                  />
                );
              })}
            </div>
          )}

          {/* Bottom floating stage card + tap-through stage selector */}
          <div className="absolute bottom-4 sm:bottom-6 left-4 right-4 sm:left-6 sm:right-6 z-20 flex flex-col lg:flex-row lg:items-end justify-between gap-3 pointer-events-none">
            <div className="pointer-events-auto max-w-md rounded-2xl bg-[var(--paper-elevated)]/92 backdrop-blur-md border border-[var(--line)] p-4 sm:p-5 shadow-lg">
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent)] tabular-nums">
                  Stage 0{activeStage.index + 1} / 0{BUILD_STAGES.length}
                </span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--paper-muted)] text-[var(--ink)] tabular-nums">
                  {activeStage.metricLabel}: {activeStage.metricValue}
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-medium tracking-[-0.02em] text-[var(--ink)] leading-tight">
                {activeStage.title}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[var(--ink-muted)] leading-relaxed">
                {activeStage.detail}
              </p>
            </div>

            {/* Tap-through stage rail — works effortlessly on cheap phones & Reel scrubbing */}
            <div className="pointer-events-auto flex items-center gap-1 overflow-x-auto max-w-full rounded-full bg-[var(--paper-elevated)]/92 backdrop-blur-md border border-[var(--line)] p-1.5 shadow-md">
              {BUILD_STAGES.map((stage) => {
                const isActive = stage.index === activeIdx;
                const isDone = stage.index < activeIdx;
                return (
                  <button
                    key={stage.id}
                    id={`stage-btn-${stage.id}`}
                    type="button"
                    onClick={() => jumpToStage(stage.index)}
                    className={`shrink-0 px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "bg-[var(--ink)] text-white shadow-sm"
                        : isDone
                          ? "text-[var(--ink)] hover:bg-[var(--paper-muted)]"
                          : "text-[var(--ink-muted)] hover:bg-[var(--paper-muted)]"
                    }`}
                  >
                    {stage.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtle drag hint */}
          <div className="hidden md:block pointer-events-none absolute top-20 right-6 z-10 font-mono text-[10px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-full bg-black/5 text-[var(--ink-muted)]">
            {showBlueprint ? "" : "Scroll to build · Drag to orbit"}
          </div>
        </div>
      </div>
    </section>
  );
}
