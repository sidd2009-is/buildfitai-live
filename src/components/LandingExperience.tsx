"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  ArrowRight,
  Bot,
  Box,
  Calculator,
  ChevronDown,
  FileDown,
  Home,
  Info,
  Layers,
  Menu,
  MessageSquareText,
  Mic,
  Moon,
  Share2,
  Sparkles,
  Sun,
  Upload,
  X,
  Zap,
} from "lucide-react";
import {
  SAMPLE_SCENE,
  getBuiltUpAreaSqft,
  type CostTier,
  type SceneJSON,
} from "@/lib/scene";
import { COST_TIERS, calculateCostEstimate, formatLakhs } from "@/lib/cost";
import { PRESETS, cloneScene } from "@/lib/presets";
import { downscalePlanImage } from "@/lib/planParser";
import { FloorPlan2D } from "./FloorPlan2D";

const HouseScene3D = dynamic(() => import("./HouseScene3D"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#120F28] text-[#E3DEFB]">
      <div className="w-8 h-8 rounded-full border-2 border-[#A49CE0]/30 border-t-[#E3DEFB] animate-spin" />
      <p className="mt-3 text-[11px] font-mono uppercase tracking-[0.16em] text-[#A49CE0]">
        Loading 3D Stage…
      </p>
    </div>
  ),
});

const PENDING_TRACE_STORAGE_KEY = "buildfitai_pending_trace_img";

const HERO_STAGES = [
  { label: "Plot", progress: 0 },
  { label: "Plan", progress: 1 },
  { label: "Walls", progress: 4 },
  { label: "Slab", progress: 5 },
  { label: "Exterior", progress: 7 },
  { label: "Inside", progress: 8 },
];

const HERO_PRESETS = PRESETS.filter((p) =>
  ["sample_2bhk", "family_3bhk", "duplex_2f", "villa_3f"].includes(p.id)
);

/* Mixed-size rounded-3xl Bento grid cards with soft pastel lavender/periwinkle/mauve/rose/blue + teal tints */
const BENTO_FEATURES = [
  {
    icon: MessageSquareText,
    title: "AI Chat in English",
    desc: 'Speak or type naturally — "make the kitchen 2 feet bigger" or "show the house" — right beside your live 3D house with instant before → after chips and 3D snapshots.',
    href: "/studio?mode=chat",
    span: "lg:col-span-7",
    bg: "linear-gradient(145deg, rgba(93,80,198,0.34) 0%, rgba(45,212,191,0.16) 55%, rgba(18,15,40,0.86) 100%)",
    border: "border-[#A49CE0]/30 hover:border-[#E3DEFB]/55",
    iconBg: "from-[#E3DEFB] via-[#A49CE0] to-[#5EEAD4] text-[#171234]",
    tag: "Offline Rules · ₹0",
    pill: "Try Chat →",
  },
  {
    icon: Layers,
    title: "2D Editor",
    desc: "Drag rooms, pull corner handles, and slide doors with live ft-in labels & calm overlap checks.",
    href: "/studio?mode=edit",
    span: "lg:col-span-5",
    bg: "linear-gradient(145deg, rgba(164,156,224,0.28) 0%, rgba(78,57,103,0.26) 55%, rgba(18,15,40,0.88) 100%)",
    border: "border-[#A49CE0]/28 hover:border-[#A49CE0]/60",
    iconBg: "from-[#A49CE0] to-[#5D50C6] text-white",
    tag: "Real CAD Sync",
    pill: "Open 2D →",
  },
  {
    icon: Box,
    title: "3D View",
    desc: "Orbit 1, 2 & 3-storey homes with day/dusk lighting, cutaway interiors, and peelable floors.",
    href: "/studio?mode=view",
    span: "lg:col-span-5",
    bg: "linear-gradient(145deg, rgba(103,150,212,0.3) 0%, rgba(47,40,90,0.28) 55%, rgba(18,15,40,0.88) 100%)",
    border: "border-[#6796D4]/30 hover:border-[#6796D4]/65",
    iconBg: "from-[#6796D4] to-[#2DD4BF] text-[#090814]",
    tag: "Live WebGL",
    pill: "Orbit 3D →",
  },
  {
    icon: Calculator,
    title: "Simple BOQ Estimate",
    desc: "No confusing city tables — just one editable overall ₹/sq ft rate and an 11-item geometry-based BOQ derived automatically from your actual rooms, walls, doors & windows.",
    href: "/studio?mode=boq",
    span: "lg:col-span-7",
    bg: "linear-gradient(145deg, rgba(204,156,186,0.26) 0%, rgba(93,80,198,0.2) 55%, rgba(18,15,40,0.88) 100%)",
    border: "border-[#CC9CBA]/30 hover:border-[#E3DEFB]/55",
    iconBg: "from-[#E3DEFB] via-[#CC9CBA] to-[#AF7AA7] text-[#1D1635]",
    tag: "Geometry-Driven",
    pill: "View BOQ →",
  },
  {
    icon: Mic,
    title: "Voice",
    desc: "Speak commands in English or Hindi (en-IN / hi-IN) beside your 3D model, with instant typing fallback always ready.",
    href: "/studio?mode=chat",
    span: "lg:col-span-6",
    bg: "linear-gradient(145deg, rgba(175,122,167,0.28) 0%, rgba(78,57,103,0.24) 55%, rgba(18,15,40,0.88) 100%)",
    border: "border-[#AF7AA7]/30 hover:border-[#CC9CBA]/60",
    iconBg: "from-[#CC9CBA] to-[#AF7AA7] text-[#1D1635]",
    tag: "en-IN · hi-IN",
    pill: "Try Voice →",
  },
  {
    icon: FileDown,
    title: "Export & Local Save",
    desc: "Save multiple projects privately in your browser, download PNG plans, print clean PDF briefs, or share via WhatsApp link.",
    href: "/studio?mode=boq",
    span: "lg:col-span-6",
    bg: "linear-gradient(145deg, rgba(45,212,191,0.22) 0%, rgba(103,150,212,0.2) 55%, rgba(18,15,40,0.88) 100%)",
    border: "border-teal-400/28 hover:border-teal-300/60",
    iconBg: "from-[#5EEAD4] to-[#6796D4] text-[#090814]",
    tag: "PNG · PDF · JSON",
    pill: "Export Brief →",
  },
];

const FAQS = [
  {
    q: "Is BuildFitAI really free (₹0)?",
    a: "Yes — ₹0 to design in 2D/3D, use English offline chat and voice, calculate a simple BOQ estimate, save projects locally, and export PNG/PDF plans.",
  },
  {
    q: "How does the floor plan upload card work?",
    a: "Your image stays 100% inside your browser (never uploaded to any server). Clicking Start Creating opens Studio’s Trace Plan tool where you calibrate scale and trace editable room boxes over it — honest manual tracing + pixel line-assist, NOT AI.",
  },
  {
    q: "Are costs and drawings approved for construction?",
    a: "No. All layouts, material quantities, and costs are indicative planning estimates only — verify structure, steel, and municipal bylaws with a qualified engineer or architect.",
  },
  {
    q: "Does chat + voice work on mobile without login?",
    a: "Yes. On mobile Studio, your live 3D house and English chat stay side-by-side in both View and Edit modes with the voice mic and input bar directly below — zero sign-up needed.",
  },
];

export function LandingExperience() {
  const router = useRouter();
  const [scene, setScene] = useState<SceneJSON>(() => cloneScene(SAMPLE_SCENE));
  const [stageProgress, setStageProgress] = useState<number>(7);
  const [nightMode, setNightMode] = useState<boolean>(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>("living");
  const [tier, setTier] = useState<CostTier>("standard");
  const [customRate, setCustomRate] = useState<number>(COST_TIERS.standard.ratePerSqft);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Meshy-style Upload Card state
  const [createMode, setCreateMode] = useState<"quick" | "agent">("quick");
  const [uploadPresetId, setUploadPresetId] = useState<string>("sample_2bhk");
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string>("");
  const [uploadNote, setUploadNote] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const currentUrl = React.useSyncExternalStore(
    () => () => {},
    () => window.location.href,
    () => ""
  );

  const builtUpSqft = useMemo(() => getBuiltUpAreaSqft(scene), [scene]);
  const cost = useMemo(
    () => calculateCostEstimate(builtUpSqft, customRate),
    [builtUpSqft, customRate]
  );

  const shareText = encodeURIComponent(
    "Apna ghar 2D me plan karo aur live 3D me dekho — BuildFitAI free spatial home studio:"
  );
  const shareUrl = encodeURIComponent(currentUrl);

  const handleSelectPreset = (id: string) => {
    const found = PRESETS.find((p) => p.id === id);
    if (!found) return;
    const fresh = cloneScene(found.scene);
    setScene(fresh);
    setSelectedRoomId(fresh.floors[0].rooms[0]?.id ?? null);
    setTier(fresh.estimate.tier);
    setCustomRate(fresh.estimate.ratePerSqft);
    setUploadPresetId(id);
  };

  const handlePlanFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setUploadNote("Please choose a PNG, JPG, or WebP floor plan image.");
      return;
    }
    try {
      const scaled = await downscalePlanImage(file);
      setUploadedPreview(scaled);
      setUploadedName(file.name);
      setUploadNote("Ready — click Start Creating to open this image in Studio's Trace Plan overlay.");
      try {
        sessionStorage.setItem(PENDING_TRACE_STORAGE_KEY, scaled);
      } catch {
        // Ignore storage quota errors; user can re-pick inside Trace modal
      }
    } catch {
      setUploadNote("Could not read that image. Try another JPG/PNG photo.");
    }
  };

  const handleRemoveUpload = () => {
    setUploadedPreview(null);
    setUploadedName("");
    setUploadNote("");
    try {
      sessionStorage.removeItem(PENDING_TRACE_STORAGE_KEY);
    } catch {
      // Ignore
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleStartCreating = () => {
    if (uploadedPreview) {
      router.push(`/studio/?mode=trace&preset=${encodeURIComponent(uploadPresetId)}`);
      return;
    }
    if (createMode === "agent") {
      router.push(`/studio/?mode=chat&preset=${encodeURIComponent(uploadPresetId)}`);
      return;
    }
    router.push(`/studio/?mode=view&preset=${encodeURIComponent(uploadPresetId)}`);
  };

  return (
    <div id="home" className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      {/* Sticky Header: Hamburger LEFT (mobile + drawer) & Logo | CENTRED Floating Glass Pill Nav | Pill CTA RIGHT */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2 pointer-events-none">
        <div className="mx-auto max-w-6xl flex items-center justify-between gap-3">
          {/* Left: Hamburger + BuildFitAI Logo */}
          <div className="pointer-events-auto flex items-center gap-2.5 shrink-0">
            <button
              id="btn-nav-drawer"
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="md:hidden inline-flex items-center justify-center rounded-full pill-nav-glass p-2.5 text-[#E3DEFB] hover:text-white transition cursor-pointer shrink-0"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
            >
              <Menu className="w-4 h-4" />
            </button>

            <a
              href="#home"
              className="inline-flex items-center gap-2 rounded-full pill-nav-glass pl-2 pr-3.5 py-1.5 shrink-0"
            >
              <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
                <rect x="2" y="2" width="28" height="28" rx="9" fill="#181336" stroke="rgba(164,156,224,0.55)" strokeWidth="1.2" />
                <path d="M16 6.8L25 11.8V21.2L16 26.2L7 21.2V11.8L16 6.8Z" stroke="#E3DEFB" strokeWidth="1.9" strokeLinejoin="round" />
                <path d="M7 11.8L16 16.8L25 11.8" stroke="#5EEAD4" strokeWidth="1.9" strokeLinejoin="round" />
                <line x1="16" y1="16.8" x2="16" y2="26.2" stroke="#CC9CBA" strokeWidth="1.9" />
              </svg>
              <span className="font-display text-sm sm:text-base font-bold tracking-[-0.025em] text-white">
                BuildFit<span className="text-[#5EEAD4]">AI</span>
              </span>
            </a>
          </div>

          {/* Centre: Floating Translucent Glass Pill Nav (key Dribbble takeaway!) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex pointer-events-auto items-center gap-1 rounded-full pill-nav-glass px-2 py-1.5"
          >
            {[
              { label: "Features", href: "#features", isRoute: false },
              { label: "How it works", href: "#how-it-works", isRoute: false },
              { label: "Studio", href: "/studio", isRoute: true },
              { label: "FAQ", href: "#faq", isRoute: false },
            ].map((item) =>
              item.isRoute ? (
                <Link
                  key={item.label}
                  href={item.href}
                  className="px-4 py-1.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-[0.16em] text-[#E3DEFB]/90 hover:text-white hover:bg-white/10 transition whitespace-nowrap"
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.label}
                  href={item.href}
                  className="px-4 py-1.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-[0.16em] text-[#E3DEFB]/90 hover:text-white hover:bg-white/10 transition whitespace-nowrap"
                >
                  {item.label}
                </a>
              )
            )}
          </nav>

          {/* Right: Glowing Ethereal Pill CTA */}
          <Link
            id="header-try-studio"
            href="/studio"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full cta-ethereal text-[#171234] px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-bold transition shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Try Studio</span>
          </Link>
        </div>
      </header>

      {/* Slide-out Mobile Glass Nav Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#070610]/75 backdrop-blur-sm flex"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="w-72 max-w-[84vw] h-full bg-[#110E24] border-r border-[#E3DEFB]/15 shadow-2xl flex flex-col p-5"
            onClick={(e) => e.stopPropagation()}
            aria-label="Site navigation"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#A49CE0]" />
                <span className="font-display text-base font-bold text-white">BuildFitAI</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-full text-[#B3ADD0] hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="mt-5 space-y-1.5 flex-1">
              {[
                { label: "Home", href: "#home", icon: Home, external: false },
                { label: "Studio (2D + 3D + Chat)", href: "/studio", icon: Box, external: true },
                { label: "Upload / Trace Plan", href: "#upload-card", icon: Upload, external: false },
                { label: "Features", href: "#features", icon: Sparkles, external: false },
                { label: "How it works", href: "#how-it-works", icon: Layers, external: false },
                { label: "Cost estimate", href: "#cost-estimate", icon: Calculator, external: false },
                { label: "FAQ", href: "#faq", icon: Info, external: false },
              ].map((item) => {
                const Icon = item.icon;
                const cls =
                  "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium text-[#E3DEFB] hover:text-white hover:bg-white/8 transition";
                if (item.external) {
                  return (
                    <Link key={item.label} href={item.href} onClick={() => setDrawerOpen(false)} className={cls}>
                      <Icon className="w-4 h-4 text-[#5EEAD4] shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                }
                return (
                  <a key={item.label} href={item.href} onClick={() => setDrawerOpen(false)} className={cls}>
                    <Icon className="w-4 h-4 text-[#A49CE0] shrink-0" />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </nav>

            <div className="pt-4 border-t border-white/10 space-y-2">
              <Link
                href="/studio"
                onClick={() => setDrawerOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full cta-ethereal text-[#171234] py-2.5 text-sm font-bold"
              >
                <span>Start Now</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <p className="text-[10px] text-[#7C759E] text-center font-mono">
                ₹0 Free · Local Browser Studio
              </p>
            </div>
          </aside>
        </div>
      )}

      <main className="flex-1 -mt-[60px]">
        {/* Dreamy Ethereal Gradient Sky Hero + Subtle Original Architectural Archway Silhouettes */}
        <section className="relative hero-mesh dark-grid-overlay overflow-x-clip border-b border-[var(--line)] pt-[88px] sm:pt-[104px] pb-14 sm:pb-20">
          {/* Original decorative house-elevation arch silhouettes at hero edges (calm framing, non-interactive) */}
          <svg
            aria-hidden="true"
            viewBox="0 0 260 520"
            className="hidden xl:block pointer-events-none select-none absolute left-0 bottom-0 w-52 h-[440px] opacity-25 text-[#E3DEFB]"
            fill="none"
          >
            <path d="M-10 520V165L95 95L165 145V520" stroke="currentColor" strokeWidth="1.2" />
            <path d="M26 520V255C26 205 64 176 95 176C126 176 164 205 164 255V520" fill="url(#archLeft)" />
            <rect x="0" y="90" width="210" height="430" fill="url(#archFadeL)" opacity="0.25" />
            <defs>
              <linearGradient id="archLeft" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E3DEFB" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#2F285A" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="archFadeL" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#A49CE0" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#090814" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 260 520"
            className="hidden xl:block pointer-events-none select-none absolute right-0 bottom-0 w-52 h-[440px] opacity-25 text-[#E3DEFB]"
            fill="none"
          >
            <path d="M270 520V165L165 95L95 145V520" stroke="currentColor" strokeWidth="1.2" />
            <path d="M234 520V255C234 205 196 176 165 176C134 176 96 205 96 255V520" fill="url(#archRight)" />
            <defs>
              <linearGradient id="archRight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#CC9CBA" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#2F285A" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>

          <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-6 sm:pt-10">
            <div className="max-w-3xl mx-auto text-center">
              {/* Calm centred eyebrow pill */}
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E3DEFB]/30 bg-[#E3DEFB]/10 px-4 py-1.5 text-[10px] sm:text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#E3DEFB] backdrop-blur-md shadow-[0_0_28px_-10px_rgba(227,222,251,0.65)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#5EEAD4]" />
                <span>2D Plan to 3D Home</span>
              </div>

              {/* HUGE bold rounded centred headline in 2-3 breathable lines */}
              <h1 className="mt-6 font-display text-[2.6rem] sm:text-6xl lg:text-[4.85rem] font-bold tracking-[-0.04em] leading-[1.01] text-white drop-shadow-[0_10px_30px_rgba(9,8,20,0.45)]">
                Design Your
                <br />
                Dream Home{" "}
                <span className="bg-gradient-to-r from-[#E3DEFB] via-[#CC9CBA] to-[#5EEAD4] bg-clip-text text-transparent">
                  in 3D
                </span>
              </h1>

              <p className="mt-5 text-base sm:text-lg text-[#E3DEFB]/82 max-w-xl mx-auto leading-relaxed">
                Calm, real 2D CAD floor planning synced live with 3D and English voice chat — free ₹0 in your browser.
              </p>
              <p className="mt-1.5 text-sm font-medium text-[#CC9CBA]">
                Build in 2D, speak in English, and see it live in 3D.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  id="cta-start-now"
                  href="/studio"
                  className="inline-flex items-center gap-2 rounded-full cta-ethereal text-[#171234] px-8 py-3.5 text-sm sm:text-base font-bold transition"
                >
                  <span>Start Now</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#upload-card"
                  className="inline-flex items-center gap-2 rounded-full pill-nav-glass hover:bg-white/15 text-white px-6 py-3.5 text-sm font-medium transition"
                >
                  <Upload className="w-4 h-4 text-[#A49CE0]" />
                  <span>Upload Plan</span>
                </a>
              </div>

              {/* Subtle stat pills */}
              <div className="mt-8 inline-flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono text-[#E3DEFB]/80">
                <span className="rounded-full bg-white/8 border border-white/12 px-3 py-1 backdrop-blur-sm">
                  <strong className="text-white tabular-nums">{scene.plot.w}×{scene.plot.d} ft</strong> Plot
                </span>
                <span className="rounded-full bg-white/8 border border-white/12 px-3 py-1 backdrop-blur-sm">
                  <strong className="text-white tabular-nums">{builtUpSqft.toLocaleString("en-IN")} sf</strong>{" "}
                  {scene.floors.length > 1 ? `${scene.floors.length}F` : "GF"}
                </span>
                <span className="rounded-full bg-white/8 border border-white/12 px-3 py-1 backdrop-blur-sm">
                  <strong className="text-[#5EEAD4] tabular-nums">
                    ₹{(cost.lowInr / 100000).toFixed(1)}–{(cost.highInr / 100000).toFixed(1)}L
                  </strong>{" "}
                  Est.
                </span>
              </div>
            </div>

            {/* Product visual rising from bottom-centre: Rounded-3xl Live Interactive 3D House Stage */}
            <div className="mt-10 sm:mt-12 min-w-0 max-w-5xl mx-auto">
              <div className="rounded-[30px] p-2 sm:p-3 bg-gradient-to-b from-[#E3DEFB]/28 via-[#A49CE0]/12 to-transparent border border-[#E3DEFB]/22 shadow-[0_38px_100px_-28px_rgba(93,80,198,0.5)] backdrop-blur-xl">
                <div className="relative h-[300px] sm:h-[420px] lg:h-[480px] w-full rounded-[22px] overflow-hidden bg-[#100D22]">
                  <HouseScene3D
                    scene={scene}
                    progress={stageProgress}
                    nightMode={nightMode}
                    selectedRoomId={selectedRoomId}
                  />

                  {/* Top overlay: Floating 3D Badge + Preset Pills + Day/Dusk */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                    <div className="pointer-events-auto flex items-center gap-1.5 min-w-0 max-w-[85%]">
                      <span
                        id="hero-3d-badge"
                        className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#13102A]/85 border border-[#A49CE0]/55 text-[#E3DEFB] px-2.5 py-1 text-[10px] font-mono font-bold tracking-wider backdrop-blur-md shadow-lg"
                      >
                        <Box className="w-3 h-3 text-[#5EEAD4]" />
                        <span>3D</span>
                      </span>

                      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-full bg-[#13102A]/78 border border-white/15 p-1 backdrop-blur-md">
                        {HERO_PRESETS.map((p) => {
                          const active =
                            scene.plot.w === p.scene.plot.w &&
                            scene.plot.d === p.scene.plot.d &&
                            scene.floors.length === p.scene.floors.length;
                          return (
                            <button
                              key={p.id}
                              id={`hero-preset-${p.id}`}
                              type="button"
                              onClick={() => handleSelectPreset(p.id)}
                              className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition whitespace-nowrap ${
                                active
                                  ? "bg-[#E3DEFB] text-[#171234] font-semibold"
                                  : "text-[#E3DEFB]/80 hover:text-white"
                              }`}
                            >
                              {p.bhk.replace(" East", "")}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      id="btn-hero-night"
                      type="button"
                      onClick={() => setNightMode((v) => !v)}
                      className="pointer-events-auto shrink-0 inline-flex items-center justify-center rounded-full bg-[#13102A]/80 border border-white/18 p-2 text-[#E3DEFB] hover:text-white shadow-sm cursor-pointer backdrop-blur-md"
                      aria-label={nightMode ? "Switch to daylight" : "Switch to dusk lighting"}
                    >
                      {nightMode ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-[#A49CE0]" />}
                    </button>
                  </div>
                </div>

                {/* Precision stage scrubber bar */}
                <div className="min-w-0 px-2 pt-3 pb-1 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-1 min-w-0">
                    {HERO_STAGES.map((st) => {
                      const active = Math.abs(stageProgress - st.progress) < 0.6;
                      return (
                        <button
                          key={st.label}
                          id={`hero-stage-${st.label.toLowerCase()}`}
                          type="button"
                          onClick={() => setStageProgress(st.progress)}
                          className={`shrink-0 px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                            active
                              ? "cta-ethereal text-[#171234] font-bold"
                              : "text-[#B3ADD0] hover:text-white hover:bg-white/8"
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                  <span className="hidden sm:inline font-mono text-[10px] text-[#A49CE0]/75 shrink-0 pr-1.5">
                    Drag to orbit · Scroll to zoom
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Meshy-style Upload Card — Glassmorphic Rounded-3xl with Violet/Mauve Glow */}
        <section id="upload-card" className="scroll-mt-24 py-14 sm:py-20 bg-[#0B0918] border-b border-[var(--line)] overflow-x-clip">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div
              className="rounded-3xl p-6 sm:p-9 border border-[#A49CE0]/25 shadow-[0_28px_80px_-28px_rgba(93,80,198,0.45)] backdrop-blur-xl"
              style={{
                background:
                  "linear-gradient(155deg, rgba(93,80,198,0.22) 0%, rgba(78,57,103,0.22) 50%, rgba(15,13,32,0.9) 100%)",
              }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A49CE0] mb-1.5">
                    Start From Anything
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-white">
                    Upload your floor plan / photo
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#B3ADD0]">
                    Drop a sketch/photo or choose a preset — stays 100% inside your browser.
                  </p>
                </div>

                {/* Quick Generate | Agent Mode Toggle */}
                <div
                  role="tablist"
                  aria-label="Creation mode"
                  className="inline-flex rounded-full bg-[#090814]/80 p-1 border border-[#E3DEFB]/18 shrink-0 self-start sm:self-auto"
                >
                  <button
                    id="toggle-quick-mode"
                    type="button"
                    role="tab"
                    aria-selected={createMode === "quick"}
                    onClick={() => setCreateMode("quick")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      createMode === "quick"
                        ? "bg-[#E3DEFB] text-[#171234]"
                        : "text-[#B3ADD0] hover:text-white"
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Quick Generate</span>
                  </button>
                  <button
                    id="toggle-agent-mode"
                    type="button"
                    role="tab"
                    aria-selected={createMode === "agent"}
                    onClick={() => setCreateMode("agent")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      createMode === "agent"
                        ? "bg-gradient-to-r from-[#A49CE0] to-[#5EEAD4] text-[#171234]"
                        : "text-[#B3ADD0] hover:text-white"
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>Agent Mode</span>
                  </button>
                </div>
              </div>

              {/* Drag-drop zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  void handlePlanFile(e.dataTransfer.files?.[0]);
                }}
                className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition ${
                  isDragging
                    ? "border-[#E3DEFB] bg-[#A49CE0]/16"
                    : "border-[#A49CE0]/28 bg-[#090814]/55 hover:border-[#E3DEFB]/50"
                }`}
              >
                <input
                  ref={fileInputRef}
                  id="landing-plan-upload"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handlePlanFile(e.target.files?.[0])}
                />

                {uploadedPreview ? (
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-left">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={uploadedPreview}
                      alt="Selected floor plan preview"
                      className="w-28 h-24 object-contain rounded-xl border border-[#A49CE0]/35 bg-[#120F28]"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate max-w-xs">
                        {uploadedName}
                      </p>
                      <p className="mt-1 text-xs text-[#5EEAD4]">
                        Loaded locally — ready for manual tracing &amp; 2-point scale in Studio.
                      </p>
                      <button
                        type="button"
                        onClick={handleRemoveUpload}
                        className="mt-2 inline-flex items-center gap-1 text-xs text-[#B3ADD0] hover:text-red-300 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Remove image</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#A49CE0]/30 via-[#CC9CBA]/25 to-[#6796D4]/25 border border-[#E3DEFB]/20 mx-auto flex items-center justify-center text-[#E3DEFB]">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-sm font-semibold text-white hover:text-[#E3DEFB] underline decoration-[#A49CE0]/70 underline-offset-4 cursor-pointer"
                      >
                        Click to upload
                      </button>
                      <span className="text-sm text-[#B3ADD0]"> or drag &amp; drop PNG / JPG plan</span>
                    </div>
                    <p className="text-[11px] font-mono text-[#7C759E]">
                      Honest note: manual overlay tracing + dark-line pixel guides (NOT AI). No server upload.
                    </p>
                  </div>
                )}
              </div>

              {uploadNote && (
                <p className="mt-3 text-xs text-[#5EEAD4] font-mono">{uploadNote}</p>
              )}

              {/* Mode details + Start Creating button */}
              <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {createMode === "quick" ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#A49CE0] mr-1">
                      Preset:
                    </span>
                    {HERO_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setUploadPresetId(p.id)}
                        className={`rounded-full px-3 py-1 text-xs font-medium border cursor-pointer transition ${
                          uploadPresetId === p.id
                            ? "bg-[#E3DEFB]/20 border-[#E3DEFB]/50 text-white"
                            : "bg-white/5 border-white/10 text-[#B3ADD0] hover:text-white"
                        }`}
                      >
                        {p.bhk.replace(" East", "")}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#E3DEFB]/85 max-w-md leading-relaxed">
                    Opens Studio with English chat &amp; voice ready beside 3D — try{" "}
                    <span className="font-mono text-[#5EEAD4]">&quot;make the kitchen 2 feet bigger&quot;</span>{" "}
                    (offline rule engine, ₹0).
                  </p>
                )}

                <button
                  id="btn-start-creating"
                  type="button"
                  onClick={handleStartCreating}
                  className="inline-flex items-center justify-center gap-2 rounded-full cta-ethereal text-[#171234] px-7 py-3 text-sm font-bold cursor-pointer transition shrink-0"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Start Creating</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Mixed-Size Glassmorphism Bento Grid Feature Cards */}
        <section id="templates" className="mx-auto max-w-6xl px-5 py-16">
<h2 className="font-display text-3xl font-bold text-white">Start from a template</h2>
<p className="mt-3 max-w-2xl text-slate-300">Pick a ready-made home, open it in Studio, then reshape rooms, walls and finishes with chat or voice. Every template uses the same cost tiers as the estimator below.</p>
<div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
{PRESETS.map((p) => (
<a key={p.id} href={`studio/?preset=${p.id}`} className="rounded-2xl border border-white/10 bg-white/5 p-5 transition hover:border-teal-300/50 hover:bg-white/10">
<span className="text-xs font-semibold uppercase tracking-widest text-teal-300">Template</span>
<span className="mt-2 block font-display text-lg font-semibold text-white">{p.label}</span>
<span className="mt-2 block text-sm text-slate-300">Open in Studio, edit in 2D, walk through in 3D and check the cost.</span>
<span className="mt-4 block text-sm font-semibold text-teal-200">Use this template →</span>
</a>))}
</div></section>
<section id="features" className="scroll-mt-24 py-16 sm:py-24 bg-[var(--bg)] border-b border-[var(--line)]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-xl mx-auto text-center mb-12">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A49CE0] mb-2">
                Creative Suite
              </p>
              <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-[-0.035em] text-white leading-[1.06]">
                Every tool inside one{" "}
                <span className="bg-gradient-to-r from-[#E3DEFB] via-[#CC9CBA] to-[#6796D4] bg-clip-text text-transparent">
                  calm studio
                </span>
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {BENTO_FEATURES.map((card) => {
                const Icon = card.icon;
                return (
                  <Link
                    key={card.title}
                    href={card.href}
                    style={{ background: card.bg }}
                    className={`${card.span} group rounded-3xl border p-7 sm:p-8 backdrop-blur-xl shadow-[0_20px_50px_-28px_rgba(7,6,16,0.9)] transition flex flex-col justify-between gap-6 ${card.border}`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-6">
                        <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br flex items-center justify-center shadow-lg ${card.iconBg}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E3DEFB]/85 bg-black/30 border border-white/14 px-3 py-1 rounded-full">
                          {card.tag}
                        </span>
                      </div>
                      <h3 className="font-display text-2xl font-bold text-white tracking-[-0.025em]">
                        {card.title}
                      </h3>
                      <p className="mt-2.5 text-sm sm:text-[15px] text-[#E3DEFB]/78 leading-relaxed max-w-xl">
                        {card.desc}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#E3DEFB] group-hover:text-[#5EEAD4] transition">
                      {card.pill}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* How it works (3 glass steps) */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-5 py-16">
<h2 className="font-display text-3xl font-bold text-white">How it works</h2>
<p className="mt-3 max-w-2xl text-slate-300">One calm workflow from first sketch to a costed design: Upload → 2D Edit → 3D View → Chat/Voice → Cost → Save/Export.</p>
<ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><li className="rounded-2xl border border-white/10 bg-white/5 p-5"><span className="text-xs font-bold text-teal-300">Step 1</span><h3 className="mt-2 font-display text-lg font-semibold text-white">Upload</h3><p className="mt-2 text-sm text-slate-300">Add a floor-plan image or start from a template.</p></li><li className="rounded-2xl border border-white/10 bg-white/5 p-5"><span className="text-xs font-bold text-teal-300">Step 2</span><h3 className="mt-2 font-display text-lg font-semibold text-white">2D Edit</h3><p className="mt-2 text-sm text-slate-300">Move rooms and walls on the flat plan until the layout fits.</p></li><li className="rounded-2xl border border-white/10 bg-white/5 p-5"><span className="text-xs font-bold text-teal-300">Step 3</span><h3 className="mt-2 font-display text-lg font-semibold text-white">3D View</h3><p className="mt-2 text-sm text-slate-300">See the same plan as a walkable 3D home.</p></li><li className="rounded-2xl border border-white/10 bg-white/5 p-5"><span className="text-xs font-bold text-teal-300">Step 4</span><h3 className="mt-2 font-display text-lg font-semibold text-white">Chat / Voice</h3><p className="mt-2 text-sm text-slate-300">Ask for changes by typing or speaking, beside the 3D view.</p></li><li className="rounded-2xl border border-white/10 bg-white/5 p-5"><span className="text-xs font-bold text-teal-300">Step 5</span><h3 className="mt-2 font-display text-lg font-semibold text-white">Cost</h3><p className="mt-2 text-sm text-slate-300">Check a clear estimate from one set of finish tiers.</p></li><li className="rounded-2xl border border-white/10 bg-white/5 p-5"><span className="text-xs font-bold text-teal-300">Step 6</span><h3 className="mt-2 font-display text-lg font-semibold text-white">Save / Export</h3><p className="mt-2 text-sm text-slate-300">Save in your browser and export a report to share.</p></li></ol></section>
<section id="cost-estimate" className="scroll-mt-24 py-16 sm:py-22 bg-[var(--bg)] border-b border-[var(--line)] overflow-x-clip">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="min-w-0 lg:col-span-6 rounded-3xl border border-[#A49CE0]/22 bg-[#0E1024] p-3.5 sm:p-5 shadow-[0_24px_70px_-28px_rgba(93,80,198,0.45)]">
              <FloorPlan2D
                scene={scene}
                variant="blueprint"
                selectedRoomId={selectedRoomId}
                onSelectRoom={(room) => setSelectedRoomId(room.id)}
              />
            </div>

            <div className="min-w-0 lg:col-span-6 space-y-5">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#5EEAD4] mb-2">
                  Simple Cost Estimate
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-white">
                  What will it cost? A quick planning range.
                </h2>
                <p className="mt-2.5 text-sm text-[#B3ADD0] leading-relaxed">
                  Adjust the overall ₹/sq ft rate for this{" "}
                  {builtUpSqft.toLocaleString("en-IN")} sq ft{" "}
                  {scene.floors.length > 1 ? `${scene.floors.length}-floor` : "ground-floor"} layout.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(COST_TIERS) as CostTier[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTier(t);
                      setCustomRate(COST_TIERS[t].ratePerSqft);
                    }}
                    className={`rounded-2xl py-2.5 px-3 border text-center cursor-pointer transition ${
                      tier === t
                        ? "cta-ethereal text-[#171234] border-transparent font-bold"
                        : "bg-white/5 border-white/14 text-[#E3DEFB] hover:border-[#A49CE0]/45"
                    }`}
                  >
                    <div className="text-xs font-semibold">{COST_TIERS[t].label}</div>
                    <div className={`font-mono text-[11px] tabular-nums ${tier === t ? "text-[#2F285A]" : "text-[#B3ADD0]"}`}>
                      ₹{COST_TIERS[t].ratePerSqft}/sf
                    </div>
                  </button>
                ))}
              </div>

              <div className="glass-panel rounded-3xl p-6 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase text-[#B3ADD0]">
                    Indicative Range (±10%)
                  </span>
                  <span className="font-display text-3xl font-bold tabular-nums text-white">
                    {formatLakhs(cost.lowInr)} – {formatLakhs(cost.highInr)}
                  </span>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[#B3ADD0]">Overall ₹ / sq ft</span>
                    <span className="font-mono font-semibold tabular-nums text-[#E3DEFB]">
                      ₹{customRate.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <input
                    id="landing-rate-slider"
                    type="range"
                    min={1200}
                    max={3000}
                    step={50}
                    value={customRate}
                    onChange={(e) => setCustomRate(Number(e.target.value))}
                    className="w-full studio-range"
                    aria-label="Overall construction rate per square foot"
                  />
                </div>

                <div className="flex items-start gap-2 text-[11px] text-[#B3ADD0] leading-relaxed">
                  <Info className="w-3.5 h-3.5 text-[#A49CE0] shrink-0 mt-0.5" />
                  <span>
                    Estimate only — not a contractor quotation or approved plan. Open Studio for the editable 11-item BOQ.
                  </span>
                </div>
              </div>

              <Link
                href="/studio?mode=boq"
                className="inline-flex items-center gap-2 rounded-full cta-ethereal text-[#171234] px-6 py-3 text-sm font-bold transition"
              >
                <span>Open BOQ in Studio</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-24 py-16 sm:py-22 bg-[#0B0918]">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-center text-white mb-9">
              Frequently asked questions
            </h2>
            <div className="divide-y divide-white/10 border border-[#E3DEFB]/15 rounded-3xl bg-[#120F28]/70 backdrop-blur-xl overflow-hidden">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left text-sm font-semibold text-white cursor-pointer hover:bg-white/5 transition"
                      aria-expanded={isOpen}
                    >
                      <span>{item.q}</span>
                      <ChevronDown className={`w-4 h-4 shrink-0 text-[#A49CE0] transition-transform ${isOpen ? "rotate-180 text-[#E3DEFB]" : ""}`} />
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 text-sm text-[#B3ADD0] leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#070610] text-[#B3ADD0] py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold text-white tracking-[-0.02em]">
                BuildFit<span className="text-[#5EEAD4]">AI</span>
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#E3DEFB] bg-[#5D50C6]/25 border border-[#A49CE0]/35 px-2.5 py-0.5 rounded-full">
                Free ₹0
              </span>
            </div>
            <p className="mt-2 text-xs text-[#7C759E] max-w-md leading-relaxed">
              Original spatial planning studio for Indian homes. All layouts, quantities, and costs are indicative estimates only — not structural, legal, or municipal drawings.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/studio" className="rounded-full cta-ethereal text-[#171234] px-5 py-2.5 text-xs font-bold transition">
              Start Now
            </Link>
            <a
              href={`https://wa.me/?text=${shareText}%20${shareUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E3DEFB]/18 hover:bg-white/10 text-white px-4 py-2.5 text-xs font-medium transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      <p className="mx-auto max-w-6xl px-5 pb-8 text-sm text-slate-400">Sign-in: this preview needs no account and has no fake sign-in. Your designs stay in this browser until accounts launch.</p></footer>
    </div>
  );
}
