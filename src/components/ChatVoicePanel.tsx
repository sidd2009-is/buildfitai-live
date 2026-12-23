"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Mic, MicOff, Send, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import {
  processChatCommand,
  sanitizeChatReply,
  type ChatPatchResponse,
} from "@/lib/chatEngine";
import type { SceneJSON } from "@/lib/scene";

export interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  text: string;
  badge?: string;
  changes?: string[];
  snapshotUrl?: string | null;
  snapshotCaption?: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

export const QUICK_PROMPTS = [
  "show the house",
  "make the kitchen 2 feet bigger",
  "make the bedroom 12x10",
  "add a bathroom",
  "remove the pooja room",
  "put the main door on the east side",
  "Jaipur sand colour",
  "what is the cost?",
];

export interface UseStudioChatOptions {
  scene: SceneJSON;
  floorIndex: number;
  onApplyPatch: (res: ChatPatchResponse) => void;
  capture3DSnapshot?: () => string | null;
}

export function useStudioChat({
  scene,
  floorIndex,
  onApplyPatch,
  capture3DSnapshot,
}: UseStudioChatOptions) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([
    {
      id: "welcome",
      role: "assistant",
      text: 'Edit your home in English by chat or voice! Try "make the kitchen 2 feet bigger", "add a bathroom", "Jaipur sand colour", ya "show the house".',
      badge: "Offline Rules",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<"en-IN" | "hi-IN">("en-IN");
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [enlarged, setEnlarged] = useState<{ url: string; caption: string } | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const msgSeqRef = useRef(0);
  const welcomeCapturedRef = useRef(false);

  const speechSupported = React.useSyncExternalStore(
    () => () => {},
    () => Boolean(window.SpeechRecognition || window.webkitSpeechRecognition),
    () => false
  );

  // Capture a crisp welcome 3D thumbnail once WebGL has rendered its initial frame
  useEffect(() => {
    if (welcomeCapturedRef.current || !capture3DSnapshot) return;
    let attempts = 0;
    const tryCapture = () => {
      if (welcomeCapturedRef.current) return;
      const snap = capture3DSnapshot();
      if (snap) {
        welcomeCapturedRef.current = true;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === "welcome"
              ? {
                  ...m,
                  snapshotUrl: snap,
                  snapshotCaption: "Live 3D preview — tap to zoom",
                }
              : m
          )
        );
      } else if (attempts < 4) {
        attempts += 1;
        timer = window.setTimeout(tryCapture, 900);
      }
    };
    let timer = window.setTimeout(tryCapture, 950);
    return () => window.clearTimeout(timer);
  }, [capture3DSnapshot]);

  const speakIfEnabled = useCallback(
    (text: string) => {
      if (!ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = voiceLang;
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore unavailable voices
      }
    },
    [ttsEnabled, voiceLang]
  );

  const sendMessage = useCallback(
    async (textOverride?: string) => {
      const query = (textOverride ?? input).trim();
      if (!query || busy) return;
      setInput("");
      msgSeqRef.current += 1;
      setMessages((m) => [...m, { id: `u-${msgSeqRef.current}`, role: "user", text: query }]);
      setBusy(true);

      // Subtle human-paced thinking beat so typing indicator renders smoothly
      const [res] = await Promise.all([
        processChatCommand(query, scene, floorIndex),
        new Promise<void>((resolve) => window.setTimeout(resolve, 260)),
      ]);

      onApplyPatch(res);

      const badge =
        res.source === "ai-proxy"
          ? `AI · ${res.provider ?? "free-tier"}`
          : res.source === "cache"
            ? "Cached"
            : "Offline Rules";

      // Defense-in-depth sanitize before inserting into rendered UI messages
      const safeReply = sanitizeChatReply(res.reply);
      const caption =
        res.changes && res.changes.length > 0 ? res.changes[0] : "Latest 3D house preview";

      msgSeqRef.current += 1;
      const assistantId = `a-${msgSeqRef.current}`;

      setMessages((m) => [
        ...m,
        {
          id: assistantId,
          role: "assistant",
          text: safeReply,
          badge,
          changes: res.changes,
          snapshotUrl: undefined,
          snapshotCaption: res.wantSnapshot ? caption : undefined,
        },
      ]);
      speakIfEnabled(safeReply);
      setBusy(false);

      // Wait briefly for React Three Fiber to commit updated geometry/colour, then snapshot the 3D canvas
      if (res.wantSnapshot && capture3DSnapshot) {
        window.setTimeout(() => {
          const snap = capture3DSnapshot();
          if (!snap) return;
          setMessages((prev) =>
            prev.map((item) =>
              item.id === assistantId
                ? { ...item, snapshotUrl: snap, snapshotCaption: caption }
                : item
            )
          );
        }, 420);
      }
    },
    [busy, capture3DSnapshot, floorIndex, input, onApplyPatch, scene, speakIfEnabled]
  );

  const toggleVoice = useCallback(() => {
    if (!speechSupported) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setInput(transcript);
        void sendMessage(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }, [listening, sendMessage, speechSupported, voiceLang]);

  return {
    messages,
    input,
    setInput,
    busy,
    listening,
    voiceLang,
    setVoiceLang,
    ttsEnabled,
    setTtsEnabled,
    speechSupported,
    enlarged,
    setEnlarged,
    sendMessage,
    toggleVoice,
  };
}

export type StudioChatController = ReturnType<typeof useStudioChat>;

interface ChatHistoryPaneProps {
  chat: StudioChatController;
  floorIndex: number;
  className?: string;
}

export function ChatHistoryPane({ chat, floorIndex, className = "" }: ChatHistoryPaneProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
  };

  useEffect(() => {
    const el = listRef.current;
    if (!el || !isNearBottomRef.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [chat.messages, chat.busy]);

  return (
    <div className={`flex flex-col min-h-0 bg-[#0B1019] text-slate-100 ${className}`}>
      {/* Dark Studio AI Header */}
      <div className="shrink-0 flex items-center justify-between gap-1.5 px-2.5 sm:px-3.5 py-2 border-b border-white/10 bg-[#0E1522]">
        <div className="inline-flex items-center gap-1.5 min-w-0">
          <span className="w-2 h-2 rounded-full bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.9)] shrink-0" />
          <Sparkles className="w-3.5 h-3.5 text-teal-300 shrink-0 hidden sm:inline" />
          <span className="text-[11px] font-semibold tracking-tight text-white truncate">
            AI Studio <span className="font-mono font-normal text-[10px] text-slate-400">F{floorIndex}</span>
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <select
            aria-label="Voice recognition language"
            value={chat.voiceLang}
            onChange={(e) => chat.setVoiceLang(e.target.value as "en-IN" | "hi-IN")}
            className="rounded-md border border-white/12 bg-[#141D2E] px-1.5 py-0.5 text-[10px] font-mono text-slate-200 cursor-pointer outline-none"
          >
            <option value="en-IN">en</option>
            <option value="hi-IN">hi</option>
          </select>
          <button
            type="button"
            onClick={() => chat.setTtsEnabled((v) => !v)}
            className={`p-1 rounded-md border transition cursor-pointer ${
              chat.ttsEnabled
                ? "bg-teal-400 text-slate-950 border-teal-300"
                : "bg-[#141D2E] border-white/12 text-slate-400 hover:text-white"
            }`}
            title={chat.ttsEnabled ? "Mute voice replies" : "Read replies aloud"}
            aria-label="Toggle spoken replies"
          >
            {chat.ttsEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Scrollable Message Stream */}
      <div
        ref={listRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto px-2.5 sm:px-3.5 py-2.5 sm:py-3 space-y-2.5 sm:space-y-3"
      >
        {chat.messages.map((m) => (
          <div
            key={m.id}
            data-chat-role={m.role}
            className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`rounded-2xl px-2.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs leading-relaxed max-w-[96%] break-words ${
                m.role === "user"
                  ? "bg-gradient-to-br from-teal-400 to-cyan-500 text-slate-950 font-medium rounded-br-sm"
                  : "bg-[#131B2A] border border-white/10 text-slate-100 rounded-bl-sm"
              }`}
            >
              <div>
                {m.role === "assistant"
                  ? sanitizeChatReply(m.text)
                  : m.text.replace(/```/g, "").trim() || "(invalid text)"}
              </div>

              {m.changes && m.changes.length > 0 && (
                <ul className="mt-1.5 pt-1.5 border-t border-white/10 space-y-0.5 font-mono text-[10px] text-teal-300 font-medium">
                  {m.changes.map((c, ci) => (
                    <li key={ci}>✓ {sanitizeChatReply(c)}</li>
                  ))}
                </ul>
              )}

              {/* Embedded live 3D house snapshot inside chat bubble */}
              {m.snapshotUrl && (
                <button
                  type="button"
                  onClick={() =>
                    chat.setEnlarged({
                      url: m.snapshotUrl!,
                      caption: m.snapshotCaption ?? "Live 3D house preview",
                    })
                  }
                  className="mt-2 block w-full text-left rounded-xl overflow-hidden border border-white/15 bg-[#090E17] group cursor-pointer"
                  aria-label="Enlarge 3D house preview"
                >
                  <div className="relative w-full aspect-[16/10] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.snapshotUrl}
                      alt={m.snapshotCaption ?? "3D house preview"}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 rounded-full bg-[#070A0F]/80 border border-white/15 text-white px-1.5 py-0.5 text-[9px] font-mono backdrop-blur-xs">
                      <Maximize2 className="w-2.5 h-2.5 text-teal-300" />
                      <span className="hidden sm:inline">Zoom</span>
                    </span>
                  </div>
                  {m.snapshotCaption && (
                    <div className="px-2 py-1 text-[9px] sm:text-[10px] font-mono text-slate-300 bg-[#0E1522] truncate">
                      {sanitizeChatReply(m.snapshotCaption)}
                    </div>
                  )}
                </button>
              )}
            </div>
            {m.badge && (
              <span className="mt-0.5 px-1 font-mono text-[8px] sm:text-[9px] uppercase tracking-wider text-slate-500">
                {m.badge}
              </span>
            )}
          </div>
        ))}

        {/* Typing / thinking indicator */}
        {chat.busy && (
          <div className="flex items-start" role="status" aria-label="Updating plan">
            <div className="rounded-2xl rounded-bl-sm bg-[#131B2A] border border-white/10 px-3 py-2 inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400 chat-dot" />
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400 chat-dot" />
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400 chat-dot" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface ChatComposerBarProps {
  chat: StudioChatController;
  className?: string;
}

export function ChatComposerBar({ chat, className = "" }: ChatComposerBarProps) {
  return (
    <div className={`shrink-0 bg-[#0E1522] border-t border-white/10 px-2.5 sm:px-3.5 py-2 space-y-1.5 ${className}`}>
      {/* Quick prompt chips */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => void chat.sendMessage(q)}
            className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-medium transition cursor-pointer whitespace-nowrap ${
              q === "show the house"
                ? "bg-teal-400/15 border-teal-400/40 text-teal-200 hover:bg-teal-400 hover:text-slate-950"
                : "bg-white/5 hover:bg-white/12 border-white/10 text-slate-300 hover:text-white"
            }`}
          >
            {q}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void chat.sendMessage();
        }}
        className="flex items-center gap-1.5"
      >
        <input
          id="chat-command-input"
          type="text"
          value={chat.input}
          onChange={(e) => chat.setInput(e.target.value)}
          placeholder='Try "show the house" or "make the kitchen bigger"'
          className="flex-1 min-w-0 rounded-xl border border-white/15 bg-[#070A0F] focus:bg-[#0A101B] px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none focus:border-teal-400 transition"
          enterKeyHint="send"
        />
        <button
          id="btn-voice-mic"
          type="button"
          onClick={chat.toggleVoice}
          disabled={!chat.speechSupported}
          title={
            chat.speechSupported
              ? chat.listening
                ? "Stop listening"
                : `Speak (${chat.voiceLang})`
              : "Voice unavailable in this browser — type instead"
          }
          aria-label="Voice input"
          className={`shrink-0 p-2 rounded-xl border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            chat.listening
              ? "bg-red-500 text-white border-red-400 animate-pulse"
              : "bg-white/8 border-white/15 text-slate-200 hover:bg-white/15 hover:text-white"
          }`}
        >
          {chat.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <button
          id="btn-chat-send"
          type="submit"
          disabled={chat.busy || !chat.input.trim()}
          aria-label="Send command"
          className="shrink-0 p-2 rounded-xl cta-glow text-slate-950 disabled:opacity-40 transition cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

      <div className="flex items-center justify-between gap-2 text-[9px] text-slate-500 leading-tight">
        <span>
          {chat.speechSupported
            ? `Voice ready (${chat.voiceLang}) · Typing always active.`
            : "Voice mic unavailable here — typing works normally."}
        </span>
        <span className="font-mono shrink-0 text-slate-400">₹0 local · No JSON</span>
      </div>
    </div>
  );
}

interface ChatZoomModalProps {
  chat: StudioChatController;
  onOpen3D?: () => void;
}

export function ChatZoomModal({ chat, onOpen3D }: ChatZoomModalProps) {
  if (!chat.enlarged) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => chat.setEnlarged(null)}
    >
      <div
        className="w-full max-w-2xl rounded-2xl overflow-hidden bg-[#0E1522] border border-white/15 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-11 px-4 border-b border-white/10 bg-[#0A0F18] flex items-center justify-between gap-2">
          <span className="text-xs font-mono text-slate-300 truncate">
            {sanitizeChatReply(chat.enlarged.caption)}
          </span>
          <button
            type="button"
            onClick={() => chat.setEnlarged(null)}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close 3D preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={chat.enlarged.url}
          alt={chat.enlarged.caption}
          className="w-full max-h-[70vh] object-contain block bg-[#070A0F]"
        />
        {onOpen3D && (
          <div className="p-3 border-t border-white/10 flex justify-end">
            <button
              type="button"
              onClick={() => {
                chat.setEnlarged(null);
                onOpen3D();
              }}
              className="rounded-full cta-glow text-slate-950 px-4 py-1.5 text-xs font-bold cursor-pointer"
            >
              Focus 3D View
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
