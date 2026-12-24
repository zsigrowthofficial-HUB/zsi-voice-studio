import { Component, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  BookOpen,
  Compass,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  Heart,
  Home,
  KeyRound,
  Library,
  LogOut,
  Mic,
  Pause,
  Play,
  Search,
  Settings,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import { api } from "./api";

// Standalone (Vercel) build: no Muse SDK. Safe-area scrim is a no-op on
// the public web; FIELDS carries the same input limits the server enforces.
function SafeAreaTopScrim(_props: { backgroundColor?: string }) {
  return null;
}
const FIELDS = {
  signUp: {
    name: { maxLength: 80, required: true },
    email: { maxLength: 200, required: true },
    password: { maxLength: 200, required: true },
  },
  logIn: { password: { maxLength: 200, required: true } },
  saveGeneration: { text: { maxLength: 5000 } },
  cartesiaTts: { pronunciationDictId: { maxLength: 200 } },
  updateProfileName: { name: { maxLength: 80, minLength: 2, required: true } },
  changeEmail: { email: { maxLength: 200, required: true } },
  changePassword: {
    currentPassword: { maxLength: 200 },
    newPassword: { maxLength: 200, minLength: 6, required: true },
  },
};

type Page = "home" | "welcome" | "tts" | "stt" | "voices" | "developers" | "settings" | "profile";
type Emotion = "excited" | "calm" | "sad" | "content" | "angry" | "scared" | "neutral";

type Voice = {
  id: string | null;
  name: string;
  language: string;
  gender: string;
  emotion: Emotion;
  description: string;
  favourite?: boolean;
  tagline?: string;
  tags?: string[];
  previewUrl?: string | null;
};

const EMOTIONS: { value: Emotion; label: string; hint: string; pitch: number; rate: number }[] = [
  { value: "excited", label: "Excited", hint: "Default", pitch: 1.25, rate: 1.08 },
  { value: "calm", label: "Calm", hint: "Fallback", pitch: 0.95, rate: 0.92 },
  { value: "sad", label: "Sad", hint: "Auto", pitch: 0.8, rate: 0.82 },
  { value: "content", label: "Content", hint: "Warm", pitch: 1.05, rate: 0.98 },
  { value: "angry", label: "Angry", hint: "Strong", pitch: 0.9, rate: 1.12 },
  { value: "scared", label: "Scared", hint: "Urgent", pitch: 1.35, rate: 1.15 },
  { value: "neutral", label: "Neutral", hint: "Plain", pitch: 1, rate: 1 },
];

// Real voices named in Cartesia's official Sonic 3.6 / Choosing-a-Voice docs.
// Full 500+ voice library loads from the account API once a key is pasted.
const PREVIEW_VOICES: Voice[] = [
  {
    id: null,
    name: "Anuj – Engaging Narrator",
    language: "Urdu / Hindi / English",
    gender: "Male",
    emotion: "excited",
    description: "Owner favourite · Urdu narrator.",
    favourite: true,
    tags: ["Owner favourite", "Narrator"],
  },
  {
    id: "db6b0ed5-d5d3-463d-ae85-518a07d3c2b4",
    name: "Skylar",
    tagline: "Friendly Guide",
    language: "en-US",
    gender: "Female",
    emotion: "content",
    description: "Stable · voice agents.",
    tags: ["Stable", "Featured"],
  },
  {
    id: "47c38ca4-5f35-497b-b1a3-415245fb35e1",
    name: "Daniel",
    language: "en-US",
    gender: "Male",
    emotion: "neutral",
    description: "Stable · voice agents.",
    tags: ["Stable", "Featured"],
  },
  {
    id: "9626c31c-bec5-4cca-baa8-f8ba9e84c8bc",
    name: "Jacqueline",
    language: "en-US",
    gender: "Female",
    emotion: "calm",
    description: "Stable · voice agents.",
    tags: ["Stable", "Featured"],
  },
  {
    id: "62ae83ad-4f6a-430b-af41-a9bede9286ca",
    name: "Gemma",
    language: "en-GB",
    gender: "Female",
    emotion: "content",
    description: "Stable · British English.",
    tags: ["Stable", "British accent", "Featured"],
  },
  {
    id: "ef191366-f52f-447a-a398-ed8c0f2943a1",
    name: "Archie",
    language: "en-GB",
    gender: "Male",
    emotion: "neutral",
    description: "Stable · British English.",
    tags: ["Stable", "British accent", "Featured"],
  },
  ...["Parker", "Jameson", "Corey"].map((name): Voice => ({
    id: null, name, language: "en", gender: "Male", emotion: "neutral",
    description: "Stable English voice.",
    tags: ["Stable"],
  })),
  ...["Emma", "Lauren"].map((name): Voice => ({
    id: null, name, language: "en", gender: "Female", emotion: "content",
    description: "Stable English voice.",
    tags: ["Stable"],
  })),
  ...["Brandon", "Cory", "Alec"].map((name): Voice => ({
    id: null, name, language: "en", gender: "Male", emotion: "excited",
    description: "Emotive character voice.",
    tags: ["Emotive", "Character"],
  })),
  ...["Lucy", "Ariana", "Dorothy"].map((name): Voice => ({
    id: null, name, language: "en", gender: "Female", emotion: "excited",
    description: "Emotive character voice.",
    tags: ["Emotive", "Character"],
  })),
];

// Sonic 3.6: 44 languages / 61 locales (Cartesia official docs)
const SONIC_LANGUAGES: { code: string; name: string }[] = [
  ["ur","Urdu"],["en","English"],["hi","Hindi / Hinglish"],["ar","Arabic"],["bn","Bengali"],["pa","Punjabi"],
  ["mr","Marathi"],["te","Telugu"],["ta","Tamil"],["gu","Gujarati"],["kn","Kannada"],["ml","Malayalam"],["or","Odia"],
  ["fr","French"],["de","German"],["es","Spanish"],["pt","Portuguese"],["it","Italian"],["nl","Dutch"],["pl","Polish"],
  ["ru","Russian"],["sv","Swedish"],["tr","Turkish"],["ja","Japanese"],["ko","Korean"],["zh","Chinese"],["tl","Tagalog"],
  ["bg","Bulgarian"],["ro","Romanian"],["cs","Czech"],["el","Greek"],["fi","Finnish"],["hr","Croatian"],["ms","Malay"],
  ["sk","Slovak"],["da","Danish"],["uk","Ukrainian"],["hu","Hungarian"],["no","Norwegian"],["vi","Vietnamese"],
  ["th","Thai"],["he","Hebrew"],["ka","Georgian"],["id","Indonesian"],
].map(([code, name]) => ({ code: code as string, name: name as string }));

const VOICE_STYLES = ["All","Stable","Emotive","Featured","Narrator","Character","British accent","Hinglish","Customer service","Commercial","eLearning","Deep","Announcer","IVR"];

const SAMPLE_RATES = [8000, 16000, 22050, 24000, 44100, 48000];

// Only four simple emotions are shown in the UI.
const SIMPLE_EMOTIONS = EMOTIONS.filter((e) =>
  ["excited", "calm", "sad", "neutral"].includes(e.value),
);

const SAD_WORDS = [
  "sad", "crying", "cry", "tears", "death", "died", "funeral", "heartbroken", "lonely",
  "goodbye forever", "miss you", "pain", "suffering", "tragedy", "grief",
  "udaas", "udasi", "dukh", "aansu", "rona", "ro raha", "ro rahi", "wafat", "inteqal",
  "janaza", "bichhad", "judai", "tanhai", "dard", "gham", "afsoos", "mar gaya", "mar gayi",
  "اداس", "دکھ", "آنسو", "رونا", "وفات", "انتقال", "جنازہ", "جدائی", "تنہائی", "درد", "غم", "افسوس",
];
const EXCITED_WORDS = [
  "amazing", "incredible", "wow", "finally", "launch", "win", "winner", "free", "offer",
  "sale", "order now", "kamaal", "zabardast", "mubarak", "jeet", "muft", "dhamaka",
  "کمال", "زبردست", "مبارک", "جیت", "مفت", "دھماکہ",
];

function detectEmotion(text: string): { emotion: Emotion; reason: string } {
  const lower = ` ${text.toLowerCase()} `;
  const sadHit = SAD_WORDS.find((w) => lower.includes(w));
  if (sadHit) return { emotion: "sad", reason: "Sad moment — SAD" };
  const excitedHit = EXCITED_WORDS.find((w) => lower.includes(w));
  const bangs = (text.match(/!/g) ?? []).length;
  if (excitedHit || bangs >= 2)
    return { emotion: "excited", reason: "High energy — EXCITED" };
  return { emotion: "calm", reason: "CALM" };
}

// Exact, clear English for voice-service failures — never a silent
// no-audio, never a fake success. Missing configuration and exhausted
// credits are named plainly so the customer (and owner) know the cause.
function friendlyVoiceError(err: unknown): string {
  const raw = err instanceof Error ? err.message : "";
  const lower = raw.toLowerCase();
  if (
    lower.includes("not configured") ||
    lower.includes("did not accept the key") ||
    lower.includes("key was not accepted") ||
    lower.includes("(401)") ||
    lower.includes("(403)")
  ) {
    return "Voice generation is not available right now — the voice service is not configured yet. Please try again later.";
  }
  if (
    lower.includes("credit") ||
    lower.includes("quota") ||
    lower.includes("insufficient") ||
    lower.includes("billing") ||
    lower.includes("(402)")
  ) {
    return "Voice generation is paused — the voice service has run out of credits. Please try again later.";
  }
  if (lower.includes("(429)") || lower.includes("rate limit") || lower.includes("too many")) {
    return "The voice service is busy right now (rate limit). Wait a moment and try again.";
  }
  if (
    !raw ||
    lower.includes("failed to fetch") ||
    lower.includes("network") ||
    lower.includes("load failed") ||
    lower.includes("timed out") ||
    lower.includes("timeout") ||
    lower.includes("something went wrong")
  ) {
    return "Voice generation could not reach the voice service. Check your connection and try again.";
  }
  return raw;
}

// Voice-language matching by code AND name. Account voices carry codes
// ("ur", "hi", "en", "en-US"); the filter offers names ("Urdu", "Hindi",
// "English") — a plain substring check matched neither, so Urdu showed
// only the preview-catalogue Anuj and English missed every en voice.
// Urdu/Hindi/Hinglish/Roman Urdu are one spoken family in Sonic, so
// they match each other (female Urdu/Hindi voices included).
function voiceMatchesLanguage(voice: Voice, filter: string): boolean {
  if (filter === "all") return true;
  const codes = voice.language.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const hay = `${voice.language} ${voice.name} ${voice.description} ${(voice.tags ?? []).join(" ")}`.toLowerCase();
  if (filter === "english") {
    return codes.some((c) => c === "en" || c.startsWith("en")) || hay.includes("english");
  }
  if (filter === "urdu" || filter === "hindi" || filter === "roman") {
    return (
      codes.some((c) => ["ur", "hi", "urdu", "hindi", "hinglish"].includes(c)) ||
      hay.includes("urdu") ||
      hay.includes("hindi") ||
      hay.includes("hinglish")
    );
  }
  return hay.includes(filter);
}

// ZSI Voice Studio logo — a soundwave mark in the ZSI brand colours
// (Primary Blue tile, beige bars, white centre bar). Used on the login
// screen, header, boot screen and error screen; the same mark ships as
// the favicon and static boot logo in index.html.
function StudioLogo({ size = 44 }: { size?: number }) {
  const gradientId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const bars: { x: number; height: number; fill: string }[] = [
    { x: 13.5, height: 14, fill: "#FFEBCD" },
    { x: 22.5, height: 26, fill: "#FFEBCD" },
    { x: 31.5, height: 38, fill: "#FFFFFF" },
    { x: 40.5, height: 26, fill: "#FFEBCD" },
    { x: 49.5, height: 14, fill: "#FFEBCD" },
  ];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="ZSI Voice Studio logo"
      className="shrink-0 drop-shadow-[0_8px_20px_rgba(18,85,216,0.35)]"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1A63E8" />
          <stop offset="55%" stopColor="#1255D8" />
          <stop offset="100%" stopColor="#0A3AA0" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill={`url(#${gradientId})`} />
      {bars.map((bar) => (
        <rect
          key={bar.x}
          x={bar.x - 2.25}
          y={32 - bar.height / 2}
          width="4.5"
          height={bar.height}
          rx="2.25"
          fill={bar.fill}
        />
      ))}
    </svg>
  );
}

type DropdownOption = { value: string; label: string };

function Dropdown({
  label,
  value,
  options,
  onChange,
  searchable = false,
}: {
  label: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  searchable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((o) => o.value === value);
  const visible = (searchable && query
    ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
    : options
  ).slice(0, 60);

  useEffect(() => {
    if (!open) return;
    function onDocClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setQuery("");
        }}
        className={`flex min-h-[52px] w-full items-center justify-between gap-2 rounded-2xl border bg-[var(--bg)] px-4 py-3 text-left font-medium ${
          open ? "border-[var(--accent)] shadow-[0_0_0_4px_rgba(18,85,216,0.14)]" : "border-[var(--border)]"
        }`}
      >
        <span className="min-w-0 truncate">{selected?.label ?? value}</span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 text-[var(--dim)] transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-lift)]"
        >
          {searchable && (
            <input
              aria-label={`Search ${label}`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search…"
              className="mb-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none"
            />
          )}
          <div className="max-h-64 overflow-y-auto">
            {visible.length === 0 ? (
              <p className="px-3.5 py-3 text-sm text-[var(--dim)]">No results found.</p>
            ) : (
              visible.map((option) => {
                const isSelected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-[15px] ${
                      isSelected
                        ? "bg-[var(--accent)] font-bold text-white"
                        : "font-medium hover:bg-[var(--surface2)]"
                    }`}
                  >
                    <span className="min-w-0 truncate">{option.label}</span>
                    {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Waveform({ active, bars = 36 }: { active: boolean; bars?: number }) {
  const heights = useMemo(
    () => Array.from({ length: bars }, (_, i) => 22 + Math.round(58 * Math.abs(Math.sin(i * 1.7)))),
    [bars],
  );
  return (
    <div className="flex h-20 items-center justify-center gap-[3px]" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className={active ? "wave-bar" : ""}
          style={{
            height: `${h}%`,
            width: 4,
            borderRadius: 999,
            background: i % 7 === 3 ? "var(--beige)" : "linear-gradient(180deg,#5ea0ff,#1255d8)",
            animationDelay: `${(i % 12) * 0.09}s`,
            opacity: active ? 1 : 0.55,
          }}
        />
      ))}
    </div>
  );
}

function loadLocal(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}
function saveLocal(key: string, value: string): boolean {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
    // Verify the write actually stuck — some in-app browsers silently
    // drop localStorage, and the UI must say so instead of faking a save.
    return (window.localStorage.getItem(key) ?? "") === value;
  } catch {
    return false;
  }
}

// Pasted keys often arrive with surrounding quotes, a "Bearer " prefix, or
// stray spaces/newlines from the copy source. Strip all of that so the key
// that gets saved and tested is the key itself.
function sanitizeApiKey(raw: string): string {
  return raw
    .trim()
    .replace(/^bearer\s+/i, "")
    .replace(/^["'`]+|["'`]+$/g, "")
    .replace(/\s+/g, "");
}

function base64ToBlob(base64: string, contentType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: contentType });
}

async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

// Soft, tasteful UI feedback sounds (WebAudio, no audio files needed).
// Only ever plays after a user tap, at low volume, and respects the toggle.
let uiAudioCtx: AudioContext | null = null;
function playUiSound(kind: "tap" | "success" | "pop" | "error" = "tap") {
  try {
    if (window.localStorage.getItem("zsi_ui_sounds") === "off") return;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    uiAudioCtx ??= new Ctor();
    if (uiAudioCtx.state === "suspended") void uiAudioCtx.resume();
    const ctx = uiAudioCtx;
    const notes: Record<typeof kind, [number, number][]> = {
      tap: [[660, 0]],
      pop: [[520, 0], [780, 0.06]],
      success: [[659, 0], [880, 0.09], [1175, 0.18]],
      error: [[220, 0], [185, 0.12]],
    };
    for (const [freq, delay] of notes[kind]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + delay;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.045, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    }
  } catch {
    /* sound is decoration only — never break the action */
  }
}

type GoogleUser = { name: string; email: string; picture: string; owner?: boolean; provider?: string };

// Owner controls unlock only for the owner's Google-verified account
// (server-set user.owner + owner email — see isOwner in StudioApp).

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (resp: { credential: string }) => void;
            ux_mode?: string;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            error_callback?: (error: { type?: string; message?: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, string>) => void;
          prompt: (
            callback?: (notification: {
              isNotDisplayed: () => boolean;
              isSkippedMoment: () => boolean;
              isDismissedMoment: () => boolean;
            }) => void,
          ) => void;
        };
      };
    };
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechResultEventLike = {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}

// Temp / disposable mail is not allowed (owner direction). This is the
// instant on-screen check for the best-known services; the server keeps
// the full block list and rejects anything this misses.
const TEMP_MAIL_PATTERNS = [
  "tempmail", "temp-mail", "tempemail", "temp-email", "temporarymail",
  "temporary-mail", "temporaryemail", "temporary-email", "tempinbox",
  "tmpmail", "tmp-mail", "mailtemp", "mail-temp", "disposablemail",
  "disposable-mail", "disposableemail", "disposable-email", "throwaway",
  "trashmail", "trash-mail", "guerrillamail", "mailinator", "yopmail",
  "minutemail", "minute-mail", "10minemail", "fakemail", "fakeinbox",
  "fake-mail", "fake-email", "emailfake", "burnermail", "burner-mail",
  "getnada", "mohmal", "emailondeck", "mailnesia", "spamgourmet",
  "inboxkitten", "anonbox", "spambox", "spamfree", "jetable", "mintemail",
  "pookmail", "mailcatch", "emailnator", "gmailnator", "discardmail",
  "instantmail", "junkmail", "killmail", "mailsac", "mailnator",
];
const TEMP_MAIL_DOMAINS = new Set([
  "grr.la", "sharklasers.com", "spam4.me", "pokemail.net", "maildrop.cc",
  "mail.tm", "mail.gw", "dropmail.me", "fexpost.com", "fexbox.org",
  "fextemp.com", "merepost.com", "chitthi.in", "any.pink", "mytemp.email",
  "generator.email", "bccto.me", "bugmenot.com", "discard.email",
  "emltmp.com", "harakirimail.com", "inboxclean.com", "kasmail.com",
  "mailexpire.com", "mailinater.com", "objectmail.com", "oneoffemail.com",
  "selfdestructingmail.com", "trashymail.com", "zoemail.com",
  "zehnminutenmail.de", "0-mail.com",
]);

function isTempMail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@").pop() ?? "";
  if (!domain.includes(".")) return false;
  if (TEMP_MAIL_DOMAINS.has(domain)) return true;
  for (const blocked of TEMP_MAIL_DOMAINS) {
    if (domain.endsWith(`.${blocked}`)) return true;
  }
  return TEMP_MAIL_PATTERNS.some((pattern) => domain.includes(pattern));
}

// A customer must never see a generic English failure ("Something went
// wrong, please try again") or a raw network/schema message. Server
// messages are already specific Roman Urdu and pass through untouched;
// anything else is translated here by what the customer was doing.
function friendlyAuthError(err: unknown, doing: "signup" | "login" | "reset" | "google"): string {
  const raw = err instanceof Error ? err.message : "";
  const lower = raw.toLowerCase();
  if (
    !raw ||
    lower.includes("something went wrong") ||
    lower.includes("failed to fetch") ||
    lower.includes("network") ||
    lower.includes("load failed") ||
    lower.includes("timed out") ||
    lower.includes("timeout")
  ) {
    return doing === "signup"
      ? "A connection problem stopped your sign-up from finishing. Check your connection and tap 'Create account' again — if your account was already created, we will tell you, and the confirmation email will be in your inbox."
      : "A connection problem occurred. Check your connection and try again.";
  }
  // Server messages are already specific — pass them through.
  if (/(confirm|already|temp mail|owner|seconds|reset link|session|google login|internet|weak|too many|sign-up is|different from|security check|confirmation|incorrect|expired)/.test(lower)) return raw;
  // Schema validation defaults arrive in English naming the field.
  if (lower.includes("email")) return "Enter a valid email, like you@gmail.com — check the spelling and try again.";
  if (lower.includes("password")) return "Create a password with at least 6 characters.";
  if (lower.includes("name")) return "Enter your name (at least 2 letters).";
  return doing === "signup"
    ? "Your account could not be created. Check your email and password and try again — if you have already signed up, log in instead."
    : "Login failed. Check your email and password and try again.";
}

// Customer login screen. Only three things ever show here: Sign up
// (name, email, create password), Login (email, password) and
// Continue with Google. No configuration fields, ever.
function LoginGate({
  googleClientId,
  recoveryToken,
  onSession,
}: {
  googleClientId: string;
  // Set when the visitor arrived from the emailed password-reset link.
  recoveryToken: string;
  onSession: (token: string, user: GoogleUser) => void;
}) {
  const [mode, setMode] = useState<"signin" | "signup" | "reset" | "newpassword">(
    recoveryToken ? "newpassword" : "signin",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [gisState, setGisState] = useState<"loading" | "ready" | "failed">("loading");
  const [gisAttempt, setGisAttempt] = useState(0);
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const initializedClientIdRef = useRef("");
  const pendingGoogleClickRef = useRef(false);
  const credentialHandlerRef = useRef<(credential: string) => void>(() => {});
  // After a successful sign-up that needs email confirmation, offer to
  // resend the confirmation email instead of leaving the customer stuck.
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);

  function switchMode(next: "signin" | "signup" | "reset" | "newpassword") {
    setMode(next);
    setError("");
    setNotice("");
    setPassword("");
    setShowPassword(false);
  }

  // Google login NEVER redirects: no Supabase authorize page, no
  // return address, no Site URL fallback. The old fallback opened
  // the Supabase authorize page with this page as its return address; Supabase
  // rejected that return address (not in its Redirect URLs allowlist) and
  // sent the owner to its default Site URL — http://localhost:3000,
  // "site can't be reached / refused to connect" — so sign-in never
  // completed. Login now happens only in this page: Google Identity
  // Services returns an ID token to the callback below, and the server
  // exchanges it with Supabase (grant_type=id_token) for a session.

  // Google's script is preloaded from index.html so it is ready before
  // the customer reaches for the button. The button they tap is Google's
  // OWN official button (renderButton, ux_mode "popup"), shown visibly —
  // a direct tap on it opens the account picker on the first click.
  // The old design hid Google's button transparently over ours and fell
  // back to One Tap prompt() on a miss; prompt() is suppressed/cooled
  // down inside embedded frames, so first clicks failed with an error
  // instead of opening the picker. prompt() is gone entirely.
  // This effect also re-runs when the mode returns to signin/signup
  // (e.g. Forgot password -> Back to login remounts the button
  // container), so the official button is always re-rendered.
  useEffect(() => {
    if (mode !== "signin" && mode !== "signup") return;
    if (!googleClientId) return;
    let cancelled = false;
    let loadTimer = 0;
    let readyTimer = 0;
    let resizeTimer = 0;
    let script: HTMLScriptElement | null = null;

    function renderOfficialButton() {
      if (cancelled || !window.google || !googleButtonRef.current) return;
      try {
        if (initializedClientIdRef.current !== googleClientId) {
          window.google.accounts.id.initialize({
            client_id: googleClientId,
            callback: (resp) => credentialHandlerRef.current(resp.credential),
            ux_mode: "popup",
            auto_select: false,
            cancel_on_tap_outside: true,
            error_callback: () => {
              if (!cancelled) {
                setError(
                  "Google sign-in did not finish. Tap 'Continue with Google' to try again, or log in with your email and password.",
                );
              }
            },
          });
          initializedClientIdRef.current = googleClientId;
        }
        const container = googleButtonRef.current;
        setGisState("loading");
        container.innerHTML = "";
        const width = Math.min(400, Math.max(240, container.clientWidth || 320));
        window.google.accounts.id.renderButton(container, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "continue_with",
          logo_alignment: "left",
          width: String(width),
        });
        // Google's iframe paints asynchronously; keep our own button
        // visible underneath until it loads, then reveal the official
        // button so the very first tap lands on Google's picker.
        const reveal = () => {
          if (cancelled) return;
          setGisState("ready");
          if (pendingGoogleClickRef.current) {
            pendingGoogleClickRef.current = false;
            setNotice("Google is ready — tap 'Continue with Google'.");
          }
        };
        const iframe = container.querySelector("iframe");
        if (iframe) {
          iframe.addEventListener("load", reveal, { once: true });
          readyTimer = window.setTimeout(reveal, 1200);
        } else {
          reveal();
        }
      } catch {
        if (!cancelled) setGisState("failed");
      }
    }

    function onScriptError() {
      if (script) script.dataset.failed = "1";
      if (!cancelled) setGisState("failed");
    }

    if (window.google) {
      renderOfficialButton();
    } else {
      setGisState("loading");
      script = document.querySelector<HTMLScriptElement>(
        'script[src="https://accounts.google.com/gsi/client"]',
      );
      if (script?.dataset.failed) {
        script.remove();
        script = null;
      }
      if (!script) {
        script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", renderOfficialButton);
      script.addEventListener("error", onScriptError);
      loadTimer = window.setTimeout(() => {
        if (!cancelled && !window.google) setGisState("failed");
      }, 8000);
    }

    function onResize() {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (window.google) renderOfficialButton();
      }, 250);
    }
    window.addEventListener("resize", onResize);

    return () => {
      cancelled = true;
      window.clearTimeout(loadTimer);
      window.clearTimeout(readyTimer);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      script?.removeEventListener("load", renderOfficialButton);
      script?.removeEventListener("error", onScriptError);
    };
  }, [googleClientId, mode, gisAttempt]);

  // Our own button shows only while Google's official button is still
  // loading (or failed). Tapping it never redirects and never calls
  // One Tap: it waits for / retries the official button, then asks for
  // one tap on it — the tap that opens the picker reliably.
  function continueWithGoogle() {
    setError("");
    if (!googleClientId) {
      setNotice("");
      setError("Google login is not available right now. Log in with your email and password below.");
      return;
    }
    pendingGoogleClickRef.current = true;
    setNotice("Loading Google sign-in…");
    if (gisState === "failed") {
      setGisState("loading");
      setGisAttempt((attempt) => attempt + 1);
    }
  }

  async function submit() {
    setError("");
    setNotice("");
    if (mode === "signup" && name.trim().length < 2) {
      setError("Enter your name.");
      return;
    }
    if (mode !== "newpassword" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError("Enter a valid email, like you@gmail.com — check the spelling and try again.");
      return;
    }
    if (mode === "signup" && email.trim().toLowerCase() === "zsigrowthofficial@gmail.com") {
      setError("This is the owner's email — sign-up is not available for it. Tap 'Continue with Google' above to log in with this Google account.");
      playUiSound("error");
      return;
    }
    if (mode !== "newpassword" && isTempMail(email)) {
      setError("Temporary email is not allowed. Use a real email, like Gmail.");
      playUiSound("error");
      return;
    }
    if ((mode === "signup" || mode === "newpassword") && password.length < 6) {
      setError("Create a password with at least 6 characters.");
      return;
    }
    if (mode === "signin" && !password) {
      setError("Enter your password.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "reset") {
        await api.requestPasswordReset({ email: email.trim() });
        setMode("signin");
        setNotice("If an account exists for this email, a password reset link has been sent. Click the link to create a new password.");
        playUiSound("success");
      } else if (mode === "newpassword") {
        const session = await api.resetPassword({ token: recoveryToken, password });
        onSession(session.token, session.user);
      } else if (mode === "signup") {
        const result = await api.signUp({ name: name.trim(), email: email.trim(), password });
        setPassword("");
        if (result.token && result.user) {
          onSession(result.token, result.user);
          return;
        }
        setMode("signin");
        if (result.alreadyRegistered) {
          setAwaitingConfirmation(false);
          setNotice(
            "An account already exists for this email — no new account was created. Log in with the same email and your existing password. Forgot it? Tap 'Forgot password?'",
          );
        } else if (result.needsConfirmation) {
          setAwaitingConfirmation(true);
          setNotice(
            `Your account is created. A confirmation email was sent to ${email.trim()} — open it (check Spam too), click the confirmation link, then log in here with the same email and password.`,
          );
        } else {
          setAwaitingConfirmation(false);
          setNotice("Your account is created. Now log in with the same email and password.");
        }
        playUiSound("success");
      } else {
        const session = await api.logIn({ email: email.trim(), password });
        onSession(session.token, session.user);
      }
    } catch (err) {
      setError(
        friendlyAuthError(
          err,
          mode === "signup" ? "signup" : mode === "reset" || mode === "newpassword" ? "reset" : "login",
        ),
      );
      // "Confirm your email" on login also gets the resend button.
      if (err instanceof Error && err.message.toLowerCase().includes("confirm your email")) {
        setAwaitingConfirmation(true);
      }
      playUiSound("error");
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (!email.trim()) {
      setError("Enter your email first, then resend the confirmation email.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await api.resendConfirmation({ email: email.trim() });
      setNotice(
        `The confirmation email was resent to ${email.trim()}. Open it (check Spam too), click the link, then log in.`,
      );
      playUiSound("success");
    } catch (err) {
      setError(friendlyAuthError(err, "signup"));
      playUiSound("error");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    credentialHandlerRef.current = (credential) => void googleCredential(credential);
  });

  async function googleCredential(credential: string) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const session = await api.googleLogIn({ credential, clientId: googleClientId });
      onSession(session.token, session.user);
    } catch (err) {
      setError(friendlyAuthError(err, "google"));
      playUiSound("error");
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3.5 outline-none focus:border-[var(--accent-bright)]";

  return (
    <div className="flex min-h-dvh-safe items-start justify-center bg-[var(--bg)] px-4 pt-3 pb-safe text-[var(--text)] sm:items-center sm:pt-6">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="w-full max-w-md rounded-[28px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-lift)] sm:p-9">
        <div className="flex flex-col items-center text-center">
          <StudioLogo size={64} />
          <h1 className="font-display mt-4 text-[26px] font-bold tracking-tight sm:text-3xl">ZSI Voice Studio</h1>
          <p className="mt-1.5 text-[15px] text-[var(--dim)]">
            {mode === "signup"
              ? "Create your account to open the studio."
              : mode === "reset"
                ? "Enter your email and we will send a reset link."
                : mode === "newpassword"
                  ? "Create a new password."
                  : "Log in to open the studio."}
          </p>
        </div>

        {(mode === "signin" || mode === "signup") && (
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-[var(--border)] bg-[var(--surface2)] p-1" role="tablist" aria-label="Login or sign up">
          {(
            [
              ["signin", "Login"],
              ["signup", "Sign up"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              onClick={() => switchMode(value)}
              className={`min-h-[46px] rounded-full font-display text-[15px] font-bold ${
                mode === value ? "bg-[var(--accent)] text-white shadow-[var(--shadow-btn)]" : "text-[var(--dim)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        )}

        {error && (
          <p className="mt-5 rounded-2xl border border-red-600/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700 dark:text-red-300" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface2)] px-4 py-3 text-sm font-medium" role="status">
            {notice}
          </p>
        )}
        {awaitingConfirmation && (mode === "signin" || mode === "signup") && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void resendConfirmation()}
            className="mt-3 min-h-[48px] w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 font-display text-sm font-bold shadow-[var(--shadow-card)] disabled:opacity-60"
          >
            Didn't get the confirmation email? Resend it
          </button>
        )}

        {(mode === "signin" || mode === "signup") && (
        <>
        <div className="relative mt-4 min-h-[52px]">
          {/* Google's official button, visible: a direct tap opens the
              account picker in-page (no redirect, no One Tap). Our own
              button sits underneath only until Google's button paints,
              so "Continue with Google" is never missing or blank. */}
          {gisState !== "ready" && (
            <button
              type="button"
              // While Google's button loads this stays visibly pending
              // and disabled, so the first real tap always lands on
              // Google's official button and opens the picker. It only
              // becomes tappable if loading failed (tap = retry).
              disabled={busy || gisState === "loading"}
              aria-busy={gisState === "loading"}
              onClick={continueWithGoogle}
              className="absolute inset-0 flex min-h-[52px] w-full items-center justify-center gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 py-3 font-display text-[15px] font-bold shadow-[var(--shadow-card)] disabled:opacity-70"
            >
              <GoogleIcon />
              {gisState === "loading" ? "Loading Google sign-in…" : "Continue with Google"}
            </button>
          )}
          <div
            ref={googleButtonRef}
            aria-label="Continue with Google"
            className={`flex min-h-[52px] items-center justify-center transition-opacity [&_iframe]:max-w-full ${
              gisState === "ready" && !busy ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          />
        </div>

        <div className="my-3 flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-[var(--dim)]" aria-hidden="true">
          <span className="h-px flex-1 bg-[var(--border)]" /> or <span className="h-px flex-1 bg-[var(--border)]" />
        </div>
        </>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {mode === "signup" && (
            <>
              <label htmlFor="signup-name" className="text-sm font-semibold">Name</label>
              <input
                {...FIELDS.signUp.name}
                id="signup-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError("");
                }}
                placeholder="Your name"
                className={inputClass}
              />
            </>
          )}
          {mode !== "newpassword" && (
            <>
              <label htmlFor="login-email" className={`block text-sm font-semibold ${mode === "signup" ? "mt-4" : mode === "reset" ? "mt-5" : ""}`}>Email</label>
              <input
                {...FIELDS.signUp.email}
                id="login-email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  // Clear stale validation the moment the email changes —
                  // an old temporary-email error/hint must never linger
                  // over a different (e.g. owner Gmail) address.
                  setError("");
                  setNotice("");
                  setAwaitingConfirmation(false);
                }}
                placeholder="you@example.com"
                className={inputClass}
              />
              {mode === "signup" && isTempMail(email) && (
                <p className="mt-1.5 text-[13px] font-medium text-red-700 dark:text-red-300" role="alert">
                  Temporary email is not allowed — use a real email.
                </p>
              )}
            </>
          )}
          {mode !== "reset" && (
            <>
              <div className={`flex items-center justify-between ${mode === "newpassword" ? "mt-5" : "mt-4"}`}>
                <label htmlFor="login-password" className="text-sm font-semibold">
                  {mode === "signup" ? "Create password" : mode === "newpassword" ? "New password" : "Password"}
                </label>
                {mode === "signin" && (
                  <button
                    type="button"
                    onClick={() => switchMode("reset")}
                    className="min-h-[44px] px-1 py-2 text-sm font-bold text-[var(--accent-bright)] underline underline-offset-4"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                {mode === "signin" ? (
                  <input
                    {...FIELDS.logIn.password}
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError("");
                    }}
                    placeholder="••••••••"
                    className={`${inputClass} pr-14`}
                  />
                ) : (
                  <input
                    {...FIELDS.signUp.password}
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError("");
                    }}
                    placeholder="At least 6 characters"
                    className={`${inputClass} pr-14`}
                  />
                )}
                <button
                  type="button"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--dim)]"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </>
          )}
          <button
            type="submit"
            disabled={busy}
            className="mt-3 min-h-[52px] w-full rounded-full bg-[var(--accent)] px-6 py-3.5 font-display text-base font-bold text-white shadow-[var(--shadow-btn)] disabled:opacity-60"
          >
            {busy
              ? "Rukein…"
              : mode === "signup"
                ? "Create account"
                : mode === "reset"
                  ? "Send reset link"
                  : mode === "newpassword"
                    ? "Save new password"
                    : "Login"}
          </button>
          {(mode === "reset" || mode === "newpassword") && (
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className="mt-2 min-h-[44px] w-full px-4 py-2 text-sm font-bold text-[var(--dim)] underline underline-offset-4"
            >
              Back to login
            </button>
          )}
        </form>
      </main>
    </div>
  );
}

// Branded boot/loading screen. Every waiting state shows this — logo,
// name and a plain note — never a blank (in dark mode, black) screen.
function BootScreen({ note }: { note: string }) {
  return (
    <div className="flex min-h-dvh-safe flex-col items-center justify-center gap-4 bg-[var(--bg)] px-6 text-center text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <StudioLogo size={72} />
      <p className="font-display text-xl font-bold tracking-tight">ZSI Voice Studio</p>
      <p className="text-[15px] text-[var(--dim)]" role="status">{note}</p>
    </div>
  );
}

// Last line of defence: if anything in the studio crashes while
// rendering (bad cached state, a third-party script, anything), the
// customer gets this recovery screen with a way back — never a black
// screen. "Back to login" clears only the saved session, nothing else.
class StudioErrorBoundary extends Component<{ children: ReactNode }, { crashed: boolean }> {
  override state = { crashed: false };
  static getDerivedStateFromError() {
    return { crashed: true };
  }
  override render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <div className="flex min-h-dvh-safe flex-col items-center justify-center gap-4 bg-[var(--bg)] px-6 text-center text-[var(--text)]">
        <SafeAreaTopScrim backgroundColor="var(--bg)" />
        <StudioLogo size={72} />
        <p className="font-display text-xl font-bold tracking-tight">ZSI Voice Studio</p>
        <p className="max-w-sm text-[15px] text-[var(--dim)]" role="alert">
          Something went wrong and the studio could not open. Tap the button below to reopen it.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-[52px] w-full max-w-xs rounded-full bg-[var(--accent)] px-6 py-3 font-display text-[15px] font-bold text-white shadow-[var(--shadow-btn)]"
        >
          Reopen the studio
        </button>
        <button
          type="button"
          onClick={() => {
            saveLocal("zsi_session_token", "");
            saveLocal("zsi_google_user", "");
            window.location.reload();
          }}
          className="min-h-[48px] w-full max-w-xs rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 py-3 font-display text-sm font-bold shadow-[var(--shadow-card)]"
        >
          Back to login
        </button>
      </div>
    );
  }
}

export function App() {
  return (
    <StudioErrorBoundary>
      <StudioApp />
    </StudioErrorBoundary>
  );
}

function StudioApp() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState<Page>("home");
  // Each page is separate; the back arrow returns to the exact page the
  // visitor came from (history stack), or Home when there is none.
  const pageHistoryRef = useRef<Page[]>([]);
  function navigate(next: Page) {
    if (next === page) return;
    pageHistoryRef.current.push(page);
    setPage(next);
  }
  function goBack() {
    const prev = pageHistoryRef.current.pop() ?? "home";
    setPage(prev === page ? "home" : prev);
  }
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [page]);
  const [soundOn, setSoundOn] = useState(() => loadLocal("zsi_ui_sounds") !== "off");
  const [theme, setTheme] = useState<Prefs["theme"]>(() => {
    const saved = loadLocal("zsi_theme");
    return saved === "light" || saved === "dark" ? saved : "system";
  });
  const [autoplay, setAutoplay] = useState(() => loadLocal("zsi_autoplay") !== "off");
  const [animations, setAnimations] = useState(() => loadLocal("zsi_animations") !== "off");
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    saveLocal("zsi_theme", theme === "system" ? "" : theme);
  }, [theme]);
  useEffect(() => {
    document.documentElement.setAttribute("data-animations", animations ? "on" : "off");
    saveLocal("zsi_animations", animations ? "" : "off");
  }, [animations]);
  const firstPageRef = useRef(true);
  useEffect(() => {
    if (firstPageRef.current) {
      firstPageRef.current = false;
      return;
    }
    playUiSound("tap");
    try { navigator.vibrate?.(8); } catch { /* optional haptic */ }
  }, [page]);
  // Owner-only: the saved key + Google Client ID keep working from device
  // storage for everyone, but the manage/paste options render ONLY when the
  // signed-in Google account is the owner's (see isOwner below).
  const [apiKey, setApiKey] = useState(() => loadLocal("zsi_cartesia_key"));
  const [googleClientId, setGoogleClientId] = useState(() => loadLocal("zsi_google_client_id"));
  // Supabase history storage: project URL + anon key live only in this
  // device's localStorage, entered via owner-gated Settings. History rows
  // sync to the owner's Supabase project when connected.
  const [supabaseUrl, setSupabaseUrl] = useState(() => loadLocal("zsi_supabase_url"));
  const [supabaseKey, setSupabaseKey] = useState(() => loadLocal("zsi_supabase_anon_key"));
  // Auth callback in the URL hash: either the Google login window returning
  // (type empty / signup) or the emailed password-reset link
  // (type=recovery — that one must show the new-password screen, not log
  // straight in).
  const [authCallback] = useState(() => {
    try {
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const token = hash.get("access_token") ?? "";
      if (token) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        return { token, type: hash.get("type") ?? "" };
      }
    } catch {
      /* no auth callback */
    }
    return { token: "", type: "" };
  });
  const [recoveryToken, setRecoveryToken] = useState(
    authCallback.type === "recovery" ? authCallback.token : "",
  );
  const [sessionToken, setSessionToken] = useState(() => {
    if (authCallback.token && authCallback.type !== "recovery") {
      saveLocal("zsi_session_token", authCallback.token);
      return authCallback.token;
    }
    return loadLocal("zsi_session_token");
  });
  const [googleUser, setGoogleUser] = useState<GoogleUser | null>(() => {
    try {
      if (!loadLocal("zsi_session_token")) return null;
      const raw = loadLocal("zsi_google_user");
      return raw ? (JSON.parse(raw) as GoogleUser) : null;
    } catch {
      return null;
    }
  });

  // Manage options unlock ONLY for the owner's Google-verified account
  // (server sets user.owner) — never for an email/password signup.
  const [sessionVerified, setSessionVerified] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  // Strictly the owner's Google-verified session: server-set owner flag
  // AND the owner email AND a session the server has verified. A cached
  // or tampered local user record alone never unlocks owner controls.
  const isOwner =
    sessionVerified &&
    googleUser?.owner === true &&
    googleUser.email.trim().toLowerCase() === "zsigrowthofficial@gmail.com";

  // Public Google config from the server: once the owner has saved it,
  // Continue with Google works on every customer's device.
  const authConfig = useQuery({
    queryKey: ["auth-config"],
    queryFn: () => api.getAuthConfig({}),
  });
  const serverGoogleClientId = authConfig.data?.googleClientId ?? "";
  // Cache the public Client ID on-device so Google's button can render
  // immediately on the next visit, without waiting for the config fetch.
  const [cachedGoogleClientId, setCachedGoogleClientId] = useState(() =>
    loadLocal("zsi_google_client_id_public"),
  );
  useEffect(() => {
    if (!serverGoogleClientId) return;
    saveLocal("zsi_google_client_id_public", serverGoogleClientId);
    setCachedGoogleClientId(serverGoogleClientId);
  }, [serverGoogleClientId]);
  const effectiveGoogleClientId = serverGoogleClientId || googleClientId || cachedGoogleClientId;
  // Shipped public config: history syncs to Supabase for every customer
  // (own-row RLS via their session token) with nothing to paste or see.
  const effectiveSupabaseUrl = supabaseUrl || authConfig.data?.supabaseUrl || "";
  const effectiveSupabaseKey = supabaseKey || authConfig.data?.supabaseAnonKey || "";
  const supabaseConnected = Boolean(effectiveSupabaseUrl && effectiveSupabaseKey);

  // Hosted build: the Cartesia key lives in the server environment, so
  // every signed-in customer gets real voices with nothing to paste. The
  // placeholder tells the server to use its own key; an owner-pasted key
  // on this device still wins.
  const effectiveApiKey = apiKey || (authConfig.data?.cartesiaConfigured ? "server-managed" : "");

  // Owner device bootstrap: a Client ID saved on this device earlier is
  // published to the server (owner-only action) so customers get the
  // Google account picker without ever seeing a config field.
  const clientIdSyncRef = useRef("");
  useEffect(() => {
    if (!googleClientId || !authConfig.data) return;
    if (serverGoogleClientId === googleClientId) return;
    if (clientIdSyncRef.current === googleClientId) return;
    clientIdSyncRef.current = googleClientId;
    api
      .saveGoogleClientId({ clientId: googleClientId, token: sessionToken || undefined })
      .then((result) => {
        if (result.ok) void queryClient.invalidateQueries({ queryKey: ["auth-config"] });
      })
      .catch(() => {});
  }, [googleClientId, serverGoogleClientId, authConfig.data, sessionToken, queryClient]);

  // Validate the stored session with the server; an expired or revoked
  // token returns the visitor to the login screen.
  const sessionCheckedRef = useRef("");
  useEffect(() => {
    if (!sessionToken || sessionCheckedRef.current === sessionToken) return;
    sessionCheckedRef.current = sessionToken;
    // Never sit on the loading screen waiting for the server: if the
    // check takes more than a few seconds (slow connection), open the
    // studio with the cached session. The check still finishes in the
    // background and an invalid token still returns to login.
    const slowTimer = window.setTimeout(() => setSessionChecked(true), 5000);
    api
      .me({ token: sessionToken })
      .then((result) => {
        window.clearTimeout(slowTimer);
        setSessionChecked(true);
        if (result.user) {
          setSessionVerified(true);
          setGoogleUser(result.user);
          saveLocal("zsi_google_user", JSON.stringify(result.user));
        } else {
          setSessionVerified(false);
          setSessionToken("");
          setGoogleUser(null);
          saveLocal("zsi_session_token", "");
          saveLocal("zsi_google_user", "");
        }
      })
      .catch(() => {
        /* offline — keep the cached session, owner controls stay hidden */
        window.clearTimeout(slowTimer);
        setSessionChecked(true);
      });
  }, [sessionToken]);

  // A session saved on this device (e.g. another tab) is picked up the
  // moment it appears, no reload needed.
  useEffect(() => {
    function pickUpSession() {
      if (googleUser || recoveryToken) return;
      const stored = loadLocal("zsi_session_token");
      if (!stored || stored === sessionToken) return;
      try {
        const raw = loadLocal("zsi_google_user");
        if (raw) setGoogleUser(JSON.parse(raw) as GoogleUser);
      } catch {
        /* validation below fills the user in */
      }
      setSessionVerified(false);
      setSessionChecked(false);
      setSessionToken(stored);
    }
    window.addEventListener("storage", pickUpSession);
    window.addEventListener("focus", pickUpSession);
    return () => {
      window.removeEventListener("storage", pickUpSession);
      window.removeEventListener("focus", pickUpSession);
    };
  }, [googleUser, recoveryToken, sessionToken]);

  // A tab that arrived with an auth callback token and now holds a
  // verified session closes itself, handing back to the studio screen.
  useEffect(() => {
    if (!sessionVerified || !authCallback.token || authCallback.type === "recovery") return;
    if (!window.opener || window.opener.closed) return;
    const timer = window.setTimeout(() => window.close(), 800);
    return () => window.clearTimeout(timer);
  }, [sessionVerified, authCallback]);

  // TTS studio state (shared so Voice Library can send a voice here)
  const [selectedVoice, setSelectedVoice] = useState<Voice>(PREVIEW_VOICES[0] as Voice);
  const [accountVoices, setAccountVoices] = useState<Voice[]>([]);
  const [ttsText, setTtsText] = useState(
    "Welcome to ZSI Growth! Today we will learn why the orders are not coming in, and how to fix it!",
  );
  const [emotion, setEmotion] = useState<Emotion>(() => {
    const saved = loadLocal("zsi_default_emotion");
    return saved === "calm" || saved === "sad" || saved === "neutral" ? saved : "excited";
  });
  const [autoEmotion, setAutoEmotion] = useState(() => loadLocal("zsi_auto_emotion") !== "off");
  const [speed, setSpeed] = useState(1);
  const [volume, setVolume] = useState(1);
  const [sampleRate, setSampleRate] = useState(48000);
  const [ttsLanguage, setTtsLanguage] = useState("ur");
  const [pronunciationDictId, setPronunciationDictId] = useState("");
  const [normalization, setNormalization] = useState("auto");
  const [speaking, setSpeaking] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState("");
  const [ttsError, setTtsError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  const history = useQuery({ queryKey: ["history"], queryFn: () => api.listHistory({}) });
  const invalidateHistory = () => queryClient.invalidateQueries({ queryKey: ["history"] });
  const saveGeneration = useMutation({
    mutationFn: (args: { text: string; emotion: string; voiceName: string; language: string; engine: string }) =>
      api.saveGeneration(args),
    onSuccess: invalidateHistory,
    onError: () => {},
  });
  const saveTranscript = useMutation({
    mutationFn: (args: { text: string; language: string; engine: string }) => api.saveTranscript(args),
    onSuccess: invalidateHistory,
    onError: () => {},
  });
  const deleteItem = useMutation({
    mutationFn: (args: { kind: "generation" | "transcript"; id: number }) => api.deleteHistoryItem(args),
    onSuccess: invalidateHistory,
    onError: () => {},
  });

  const supabaseHistory = useQuery({
    queryKey: ["supabase-history", effectiveSupabaseUrl, sessionToken],
    queryFn: () =>
      api.supabaseHistory({
        projectUrl: effectiveSupabaseUrl,
        anonKey: effectiveSupabaseKey,
        accessToken: sessionToken || undefined,
      }),
    enabled: supabaseConnected && Boolean(googleUser) && Boolean(sessionToken),
    retry: false,
  });
  const invalidateSupabase = () =>
    queryClient.invalidateQueries({ queryKey: ["supabase-history"] });

  // Save locally (app history) and, when connected, to Supabase too.
  function persistGeneration(args: { text: string; emotion: string; voiceName: string; language: string; engine: string }) {
    saveGeneration.mutate(args);
    if (supabaseConnected) {
      api
        .supabaseInsert({ projectUrl: effectiveSupabaseUrl, anonKey: effectiveSupabaseKey, accessToken: sessionToken || undefined, kind: "generation", ...args })
        .then(invalidateSupabase)
        .catch(() => {});
    }
  }
  function persistTranscript(args: { text: string; language: string; engine: string }) {
    saveTranscript.mutate(args);
    if (supabaseConnected) {
      api
        .supabaseInsert({ projectUrl: effectiveSupabaseUrl, anonKey: effectiveSupabaseKey, accessToken: sessionToken || undefined, kind: "transcript", ...args })
        .then(invalidateSupabase)
        .catch(() => {});
    }
  }

  // Supabase is the source of truth when it answers; local history is the
  // fallback so nothing disappears if Supabase is unreachable.
  const generationItems = supabaseHistory.data
    ? supabaseHistory.data.generations.map((g) => ({
        id: g.id,
        source: "supabase" as const,
        text: g.text,
        meta: `${g.voiceName} · ${g.emotion.toUpperCase()} · ${g.engine} · ${new Date(g.createdAt).toLocaleString()}`,
      }))
    : (history.data?.generations ?? []).map((g) => ({
        id: String(g.id),
        source: "local" as const,
        text: g.text,
        meta: `${g.voiceName} · ${g.emotion.toUpperCase()} · ${g.engine} · ${new Date(g.createdAt).toLocaleString()}`,
      }));
  const transcriptItems = supabaseHistory.data
    ? supabaseHistory.data.transcripts.map((t) => ({
        id: t.id,
        source: "supabase" as const,
        text: t.text,
        meta: `${t.language} · ${t.engine} · ${new Date(t.createdAt).toLocaleString()}`,
      }))
    : (history.data?.transcripts ?? []).map((t) => ({
        id: String(t.id),
        source: "local" as const,
        text: t.text,
        meta: `${t.language} · ${t.engine} · ${new Date(t.createdAt).toLocaleString()}`,
      }));

  function deleteHistory(kind: "generation" | "transcript", source: "supabase" | "local", id: string) {
    if (source === "supabase" && supabaseConnected) {
      api
        .supabaseDelete({ projectUrl: effectiveSupabaseUrl, anonKey: effectiveSupabaseKey, accessToken: sessionToken || undefined, kind, id })
        .then(invalidateSupabase)
        .catch(() => {});
    } else {
      deleteItem.mutate({ kind, id: Number(id) });
    }
  }

  const autoLoadedKeyRef = useRef("");
  useEffect(() => {
    if (effectiveApiKey && autoLoadedKeyRef.current !== effectiveApiKey) {
      autoLoadedKeyRef.current = effectiveApiKey;
      fetchAccountVoices(effectiveApiKey).catch((err) => {
        autoLoadedKeyRef.current = "";
        setTtsError(friendlyVoiceError(err));
      });
    }
    // fetchAccountVoices is stable enough for this auto-load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveApiKey]);

  const detected = useMemo(() => detectEmotion(ttsText), [ttsText]);
  const effectiveEmotion: Emotion = autoEmotion ? detected.emotion : emotion;

  // Cartesia calls go through the server proxy: the browser cannot call
  // api.cartesia.ai directly (CORS kills it as "Failed to fetch").
  async function fetchAccountVoices(key: string): Promise<Voice[]> {
    const { voices } = await api.cartesiaVoices({ apiKey: key });
    const all: Voice[] = voices.map((v) => ({
      ...v,
      emotion: "neutral" as Emotion,
      favourite: /anuj/i.test(v.name),
    }));
    all.sort((a, b) => Number(b.favourite ?? false) - Number(a.favourite ?? false));
    setAccountVoices(all);
    const anuj = all.find((v) => /anuj/i.test(v.name));
    if (anuj) setSelectedVoice(anuj);
    return all;
  }

  // Voice Library preview plays the voice's OWN sample
  // (preview_file_url from the live Cartesia library, same name, same
  // voice). No browser-voice stand-in impersonating the voice: when the
  // sample cannot be loaded, the visitor gets a clear unavailable state.
  async function previewVoice(voice: Voice) {
    setTtsError("");
    setTtsNotice("");
    previewAudioRef.current?.pause();
    let sampleUrl = voice.previewUrl ?? null;
    let sampleName = voice.name;
    if (!sampleUrl && effectiveApiKey) {
      try {
        const all = await fetchAccountVoices(effectiveApiKey);
        const shortName = voice.name.split("–")[0]?.trim().toLowerCase() ?? "";
        const match =
          all.find((v) => voice.id && v.id === voice.id) ??
          all.find((v) => shortName && v.name.toLowerCase().startsWith(shortName));
        if (match?.previewUrl) {
          sampleUrl = match.previewUrl;
          sampleName = match.name;
        }
      } catch (err) {
        playUiSound("error");
        setTtsError(friendlyVoiceError(err));
        return;
      }
    }
    if (!sampleUrl) {
      playUiSound("error");
      setTtsError(
        `The preview sample for ${voice.name} is not available right now. Please try again later.`,
      );
      return;
    }
    const audio = new Audio(sampleUrl);
    previewAudioRef.current = audio;
    try {
      await audio.play();
      setSpeaking(true);
      audio.onended = () => setSpeaking(false);
      setTtsNotice(`Playing preview · ${sampleName}`);
    } catch {
      setSpeaking(false);
      playUiSound("error");
      setTtsError(`The preview sample for ${voice.name} could not play. Please try again.`);
    }
  }

  async function generateSpeech(textOverride?: string) {
    const text = (textOverride ?? ttsText).trim();
    setTtsError("");
    setTtsNotice("");
    if (!text) {
      setTtsError("Write some text first.");
      return;
    }
    const emo = autoEmotion ? detectEmotion(text).emotion : emotion;
    if (autoEmotion) setEmotion(emo);

    // No studio voice configured: say so exactly. No browser-voice
    // stand-in, no fake success, no history row, no download.
    if (!effectiveApiKey) {
      playUiSound("error");
      setTtsError(
        "Voice generation is not available right now — the voice service is not configured yet. Please try again later.",
      );
      return;
    }

    setGenerating(true);
    try {
      // Preview-catalogue voices (e.g. Anuj) have no account ID until
      // the library loads; resolve the real voice first.
      let voice = selectedVoice;
      if (!voice.id) {
        const all = await fetchAccountVoices(effectiveApiKey);
        const found =
          all.find((v) => v.name.toLowerCase().startsWith(voice.name.split("–")[0]?.trim().toLowerCase() ?? "")) ??
          all.find((v) => /anuj/i.test(v.name));
        if (found) voice = found;
      }
      if (!voice.id) {
        throw new Error("The selected voice is not available right now. Open the Voice Library, refresh voices, and try again.");
      }
      const { audioBase64, contentType } = await api.cartesiaTts({
        apiKey: effectiveApiKey,
        transcript: text,
        voiceId: voice.id,
        language: ttsLanguage,
        emotion: emo,
        speed,
        volume,
        sampleRate,
        pronunciationDictId: pronunciationDictId.trim() || undefined,
        normalization,
      });
      if (!audioBase64) {
        throw new Error("Voice generation returned no audio. Please try again.");
      }
      const blob = base64ToBlob(audioBase64, contentType);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      playUiSound("success");
      setTtsNotice(`Ready · ${voice.name} · ${emo.toUpperCase()}`);
      persistGeneration({
        text,
        emotion: emo,
        voiceName: voice.name,
        language: ttsLanguage,
        engine: "Sonic 3.6 (Cartesia)",
      });
      if (autoplay) {
        window.setTimeout(() => {
          audioRef.current?.play().catch(() => {
            setTtsNotice(`Ready · ${voice.name} · ${emo.toUpperCase()} — tap play on the player to listen.`);
          });
        }, 60);
      } else {
        setTtsNotice(`Ready · ${voice.name} · ${emo.toUpperCase()} — tap play on the player to listen.`);
      }
    } catch (err) {
      playUiSound("error");
      setTtsError(friendlyVoiceError(err));
    } finally {
      setGenerating(false);
    }
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    previewAudioRef.current?.pause();
    audioRef.current?.pause();
    setSpeaking(false);
  }

  const prefs: Prefs = {
    theme,
    soundOn,
    defaultEmotion: emotion,
    autoplay,
    animations,
  };
  function applyPrefs(next: Partial<Prefs>) {
    if (next.theme !== undefined) setTheme(next.theme);
    if (next.soundOn !== undefined) {
      setSoundOn(next.soundOn);
      saveLocal("zsi_ui_sounds", next.soundOn ? "on" : "off");
      if (next.soundOn) window.setTimeout(() => playUiSound("success"), 30);
    }
    if (next.autoplay !== undefined) {
      setAutoplay(next.autoplay);
      saveLocal("zsi_autoplay", next.autoplay ? "" : "off");
    }
    if (next.animations !== undefined) setAnimations(next.animations);
    if (next.defaultEmotion !== undefined) {
      setEmotion(next.defaultEmotion);
      setAutoEmotion(false);
      saveLocal("zsi_default_emotion", next.defaultEmotion);
      saveLocal("zsi_auto_emotion", "off");
    }
  }

  const navItems: { page: Page; label: string; icon: typeof Home }[] = [
    { page: "home", label: "Home", icon: Home },
    { page: "welcome", label: "Guide", icon: Compass },
    { page: "tts", label: "Speak", icon: AudioLines },
    { page: "stt", label: "Listen", icon: Mic },
    { page: "voices", label: "Voices", icon: Library },
    // Developers/API/SQL/config are owner-only (ZSI Growth) — never in customer navigation.
    ...(isOwner ? [{ page: "developers" as Page, label: "Developers", icon: Code2 }] : []),
    { page: "settings", label: "Settings", icon: Settings },
  ];

  const mobileNavItems = navItems; // Developers/Dev appears only for the owner

  // Cached session: confirm with the server before rendering the studio
  // (visible branded loader, 5s cap above — never a black screen).
  if (googleUser && sessionToken && !sessionChecked && !recoveryToken) {
    return <BootScreen note="Opening the studio…" />;
  }

  // Login-first for everyone: the studio opens only after login. A
  // password-reset link always lands on the new-password screen first.
  if (!googleUser || recoveryToken) {
    return (
      <LoginGate
        googleClientId={effectiveGoogleClientId}
        recoveryToken={recoveryToken}
        onSession={(token, user) => {
          setRecoveryToken("");
          setSessionVerified(true);
          setSessionChecked(true);
          setSessionToken(token);
          saveLocal("zsi_session_token", token);
          setGoogleUser(user);
          saveLocal("zsi_google_user", JSON.stringify(user));
          playUiSound("success");
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />

      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/85 pt-safe shadow-[0_8px_32px_-16px_rgba(18,85,216,0.25)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 sm:gap-4 sm:px-8 sm:py-4">
          <button
            type="button"
            onClick={() => navigate("home")}
            aria-label="ZSI Voice Studio home"
            className="flex items-center gap-2.5 text-left"
          >
            <StudioLogo size={44} />
            <span className="leading-tight">
              <span className="font-display block text-base font-bold tracking-tight">ZSI Voice Studio</span>
              <span className="hidden text-xs text-[var(--dim)] min-[420px]:block">Sonic 3.6 · Urdu-first</span>
            </span>
          </button>
          <nav className="ml-auto hidden items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-card)] md:flex" aria-label="Main">
            {navItems.map((item) => (
              <button
                key={item.page}
                type="button"
                onClick={() => navigate(item.page)}
                aria-current={page === item.page ? "page" : undefined}
                className={`rounded-full px-3.5 py-2 text-sm font-medium ${
                  page === item.page
                    ? "bg-[var(--accent)] text-white"
                    : "text-[var(--dim)] hover:text-[var(--text)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <button
            type="button"
            aria-label={soundOn ? "Turn UI sounds off" : "Turn UI sounds on"}
            aria-pressed={soundOn}
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              saveLocal("zsi_ui_sounds", next ? "on" : "off");
              if (next) window.setTimeout(() => playUiSound("success"), 30);
            }}
            className="ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)] md:ml-3"
          >
            {soundOn ? <Volume2 className="h-5 w-5" aria-hidden="true" /> : <VolumeX className="h-5 w-5" aria-hidden="true" />}
          </button>
          <div className="shrink-0">
            {googleUser ? (
              <button
                type="button"
                onClick={() => navigate("profile")}
                aria-label="Your profile"
                className="flex min-h-11 items-center gap-2 rounded-full text-sm"
              >
                {googleUser.picture ? (
                  <img src={googleUser.picture} alt="" className="h-8 w-8 rounded-full" />
                ) : null}
                <span className="hidden max-w-28 truncate font-medium sm:block">{googleUser.name}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate("settings")}
                aria-label="Continue with Google"
                className="flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-semibold"
              >
                <span className="font-display text-base font-bold" aria-hidden="true">G</span>
                <span className="hidden min-[420px]:inline">Continue with Google</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-48 sm:px-8 md:pb-20">
        {(ttsError || ttsNotice) && (
          <div
            className={`sticky top-[76px] z-20 mt-4 rounded-2xl border px-4 py-3 shadow-[var(--shadow-lift)] ${
              ttsError
                ? "border-red-600/40 bg-red-500/10 text-red-700 dark:text-red-300"
                : "border-[var(--border)] bg-[var(--surface)]"
            }`}
            role={ttsError ? "alert" : "status"}
          >
            <div className="flex items-start gap-3">
              <p className="flex-1 text-sm font-semibold">{ttsError || ttsNotice}</p>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => {
                  setTtsError("");
                  setTtsNotice("");
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg leading-none"
              >
                ×
              </button>
            </div>
            {audioUrl && page !== "tts" && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <audio ref={audioRef} src={audioUrl} controls className="min-w-56 flex-1" aria-label="Generated audio player" />
                <a
                  href={audioUrl}
                  download="zsi-voice-studio.wav"
                  className="flex items-center gap-2 rounded-full bg-[var(--beige)] px-4 py-2.5 text-sm font-semibold text-[#050b1f]"
                >
                  <Download className="h-4 w-4" /> Download WAV
                </a>
              </div>
            )}
          </div>
        )}
        {(page === "home" || (page === "developers" && !isOwner)) && (
          <HomePage
            isOwner={isOwner}
            speaking={speaking}
            generating={generating}
            hasKey={Boolean(effectiveApiKey)}
            selectedVoice={selectedVoice}
            onDemo={(text) => generateSpeech(text)}
            onStop={stopSpeaking}
            go={navigate}
            setEmotionAndGo={(emo) => {
              setEmotion(emo);
              setAutoEmotion(false);
              navigate("tts");
            }}
          />
        )}
        {page === "welcome" && (
          <WelcomePage
            onBack={goBack}
            isOwner={isOwner}
            hasKey={Boolean(effectiveApiKey)}
            selectedVoiceName={selectedVoice.name}
            go={navigate}
            onWelcomeVoice={() => generateSpeech("Welcome to ZSI Voice Studio! Turn your text into studio-quality voice, right here.")}
            speaking={speaking}
            generating={generating}
          />
        )}
        {page === "tts" && (
          <section aria-label="Text to Speech studio" className="pt-6 sm:pt-10">
            <PageBackButton onBack={goBack} />
            <h1 className="font-display mt-5 text-4xl font-bold tracking-tight sm:text-5xl">Speak</h1>
            <p className="mt-2 text-[var(--dim)]">Write. Listen. Download.</p>

            <div className="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
              <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-7">
                <div className="flex items-center justify-end">
                  <span className="text-xs text-[var(--dim)]">{ttsText.length} / 5000</span>
                </div>
                <label htmlFor="tts-text" className="mt-4 block text-sm font-semibold">
                  Your script
                </label>
                <textarea
                  {...FIELDS.saveGeneration.text}
                  id="tts-text"
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value.slice(0, 5000))}
                  rows={7}
                  className="mt-2 w-full rounded-[16px] border border-[var(--border)] bg-[var(--bg)] p-5 text-base leading-relaxed outline-none focus:border-[var(--accent-bright)]"
                  placeholder="Write your script here… Urdu, Roman Urdu, or English."
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    "Amazing! The order just came in — incredible!",
                    "Today my heart feels so heavy, the tears will not stop…",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setTtsText(sample)}
                      className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--dim)]"
                    >
                      {sample.slice(0, 34)}…
                    </button>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="SSML helpers">
                  <span className="text-xs font-bold uppercase tracking-wide text-[var(--dim)]">Tags</span>
                  {[
                    ["Pause 0.5s", '<break time="0.5s"/>'],
                    ["Spell code", "<spell>ABC123</spell>"],
                    ["Excited tag", '<emotion value="excited"/>'],
                    ["Laughter", "[laughter]"],
                    ["Slow tag", '<speed ratio="0.85"/>'],
                  ].map(([label, tag]) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setTtsText((prev) => `${prev.trim()} ${tag} `)}
                      className="rounded-full bg-[var(--surface2)] px-3 py-1.5 text-xs font-semibold"
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <Waveform active={speaking || generating} />

                {autoEmotion && (
                  <p className="rounded-xl bg-[var(--surface2)] px-3.5 py-2.5 text-sm" role="status">
                    <Sparkles className="mr-1.5 inline h-4 w-4 text-[var(--accent-bright)]" aria-hidden="true" />
                    {detected.reason}
                  </p>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => generateSpeech()}
                    disabled={generating}
                    className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 font-display shadow-[var(--shadow-btn)] text-base font-bold text-white disabled:opacity-60"
                  >
                    {generating ? <AudioLines className="h-5 w-5 animate-pulse" /> : <Play className="h-5 w-5" />}
                    {generating ? "Generating…" : "Generate & Play"}
                  </button>
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="flex items-center gap-2 rounded-full border border-[var(--border)] px-5 py-3 font-semibold"
                  >
                    <Square className="h-4 w-4" /> Stop
                  </button>
                  {audioUrl ? (
                    <a
                      href={audioUrl}
                      download="zsi-voice-studio.wav"
                      className="flex items-center gap-2 rounded-full bg-[var(--beige)] px-5 py-3 font-semibold text-[#050b1f]"
                    >
                      <Download className="h-4 w-4" /> Download WAV
                    </a>
                  ) : (
                    <span className="text-xs text-[var(--dim)]">WAV, in the studio voice.</span>
                  )}
                </div>
                {audioUrl && (
                  <audio ref={audioRef} src={audioUrl} controls className="mt-4 w-full" aria-label="Generated audio player" />
                )}
                {!audioUrl && <audio ref={audioRef} className="hidden" aria-hidden="true" />}
              </div>

              <div className="space-y-6">
                <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-7">
                  <h2 className="font-display flex items-center gap-2 text-lg font-bold">
                    Voice
                    {selectedVoice.favourite && <Heart className="h-4 w-4 fill-red-500 text-red-500" aria-hidden="true" />}
                  </h2>
                  <div className="mt-3">
                    <Dropdown
                      label="Change voice"
                      searchable
                      value={`${selectedVoice.name}|${selectedVoice.id ?? ""}`}
                      options={(accountVoices.length > 0 ? accountVoices : PREVIEW_VOICES).map((v) => ({
                        value: `${v.name}|${v.id ?? ""}`,
                        label: v.name,
                      }))}
                      onChange={(value) => {
                        const list = accountVoices.length > 0 ? accountVoices : PREVIEW_VOICES;
                        const voice = list.find((v) => `${v.name}|${v.id ?? ""}` === value);
                        if (voice) setSelectedVoice(voice);
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate("voices")}
                    className="mt-3 text-sm font-bold text-[var(--accent-bright)]"
                  >
                    View all voices →
                  </button>
                  <p className="mt-5 text-sm font-semibold">Language</p>
                  <div className="mt-1.5">
                    <Dropdown
                      label="Language"
                      searchable
                      value={ttsLanguage}
                      options={SONIC_LANGUAGES.map((lang) => ({ value: lang.code, label: lang.name }))}
                      onChange={setTtsLanguage}
                    />
                  </div>
                </div>

                <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-7">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-lg font-bold">Emotion</h2>
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={autoEmotion}
                        onChange={(e) => {
                          setAutoEmotion(e.target.checked);
                          saveLocal("zsi_auto_emotion", e.target.checked ? "" : "off");
                        }}
                        className="h-5 w-5 accent-[#1255d8]"
                        aria-label="Auto-detect emotion from text"
                      />
                      Auto-detect
                    </label>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Emotion selector">
                    {SIMPLE_EMOTIONS.map((emo) => (
                      <button
                        key={emo.value}
                        type="button"
                        onClick={() => {
                          setEmotion(emo.value);
                          setAutoEmotion(false);
                        }}
                        aria-pressed={effectiveEmotion === emo.value}
                        className={`rounded-2xl border px-3 py-2.5 text-left ${
                          effectiveEmotion === emo.value
                            ? "border-transparent bg-[var(--accent)] text-white"
                            : "border-[var(--border)]"
                        }`}
                      >
                        <span className="block text-sm font-bold uppercase tracking-wide">{emo.label}</span>
                        <span className={`block text-xs ${effectiveEmotion === emo.value ? "text-white/80" : "text-[var(--dim)]"}`}>
                          {emo.hint}
                        </span>
                      </button>
                    ))}
                  </div>

                  <label htmlFor="speed" className="mt-5 flex justify-between text-sm font-semibold">
                    Speed <span>{speed.toFixed(2)}×</span>
                  </label>
                  <input
                    id="speed"
                    type="range"
                    min={0.6}
                    max={1.5}
                    step={0.05}
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className="w-full accent-[#1255d8]"
                  />
                  <label htmlFor="volume" className="mt-3 flex justify-between text-sm font-semibold">
                    Volume <span>{volume.toFixed(2)}×</span>
                  </label>
                  <input
                    id="volume"
                    type="range"
                    min={0.5}
                    max={2}
                    step={0.05}
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="w-full accent-[#1255d8]"
                  />

                  <p className="mt-5 text-sm font-semibold">
                    Sample rate
                  </p>
                  <div className="mt-1.5">
                    <Dropdown
                      label="Sample rate"
                      value={String(sampleRate)}
                      options={SAMPLE_RATES.map((rate) => ({
                        value: String(rate),
                        label: `${rate / 1000} kHz${rate === 48000 ? " — best" : ""}`,
                      }))}
                      onChange={(value) => setSampleRate(Number(value))}
                    />
                  </div>
                  <p className="mt-2 text-xs text-[var(--dim)]">Max quality 48 kHz.</p>

                  <label htmlFor="pronunciation-dict" className="mt-5 block text-sm font-semibold">
                    Pronunciation dictionary ID <span className="font-normal text-[var(--dim)]">(optional)</span>
                  </label>
                  <input
                    {...FIELDS.cartesiaTts.pronunciationDictId}
                    id="pronunciation-dict"
                    type="text"
                    autoComplete="off"
                    value={pronunciationDictId}
                    onChange={(e) => setPronunciationDictId(e.target.value)}
                    placeholder="pronunciation_dict_id (optional)"
                    className="mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-sm outline-none focus:border-[var(--accent-bright)]"
                  />
                  <p className="mt-4 text-sm font-semibold">
                    Text normalization
                  </p>
                  <div className="mt-1.5">
                    <Dropdown
                      label="Text normalization"
                      value={normalization}
                      options={[
                        { value: "auto", label: "Auto" },
                        { value: "off", label: "Off" },
                        { value: "ur", label: "Urdu" },
                        { value: "en-IN", label: "English (India)" },
                        { value: "hi", label: "Hindi / Hinglish" },
                      ]}
                      onChange={setNormalization}
                    />
                  </div>
                  
                </div>
              </div>
            </div>

            <HistoryList
              title="History"
              items={generationItems}
              empty="Nothing here yet. Create your first voice."
              onDelete={(item) => deleteHistory("generation", item.source, item.id)}
              onReuse={(text) => setTtsText(text)}
            />
          </section>
        )}

        {page === "stt" && (
          <SttPage
            onBack={goBack}
            apiKey={effectiveApiKey}
            onSaveTranscript={(text, language, engine) => persistTranscript({ text, language, engine })}
            historyItems={transcriptItems}
            onDeleteTranscript={(item) => deleteHistory("transcript", item.source, item.id)}
          />
        )}

        {page === "voices" && (
          <VoicesPage
            onBack={goBack}
            apiKey={effectiveApiKey}
            accountVoices={accountVoices}
            selectedVoice={selectedVoice}
            onLoadAccountVoices={async () => {
              const voices = await fetchAccountVoices(effectiveApiKey);
              return voices.length;
            }}
            onSelect={(voice) => {
              setSelectedVoice(voice);
              setEmotion(voice.emotion);
              navigate("tts");
            }}
            onPreview={(voice) => void previewVoice(voice)}
          />
        )}

        {page === "developers" && isOwner && (
          <DevelopersPage
            onBack={goBack}
            voiceId={selectedVoice.id}
            voiceName={selectedVoice.name}
            emotion={effectiveEmotion}
            speed={speed}
            volume={volume}
            sampleRate={sampleRate}
          />
        )}

        {page === "profile" && googleUser && (
          <ProfilePage
            onBack={goBack}
            user={googleUser}
            token={sessionToken}
            prefs={prefs}
            onPrefsChange={applyPrefs}
            onUserUpdated={(user) => {
              setGoogleUser(user);
              saveLocal("zsi_google_user", JSON.stringify(user));
            }}
            onSignOut={() => {
              setSessionVerified(false);
              if (sessionToken) {
                void api.logOut({ token: sessionToken }).catch(() => {});
                setSessionToken("");
                saveLocal("zsi_session_token", "");
              }
              setGoogleUser(null);
              saveLocal("zsi_google_user", "");
              pageHistoryRef.current = [];
              setPage("home");
            }}
          />
        )}

        {page === "settings" && (
          <SettingsPage
            onBack={goBack}
            prefs={prefs}
            onPrefsChange={applyPrefs}
            onOpenProfile={() => navigate("profile")}
            isOwner={isOwner}
            apiKey={apiKey}
            onSaveKey={(key) => {
              setApiKey(key);
              return saveLocal("zsi_cartesia_key", key);
            }}
            onTestKey={async (key) => {
              const voices = await fetchAccountVoices(key);
              return voices.length;
            }}
            googleClientId={effectiveGoogleClientId}
            onSaveGoogleClientId={(id) => {
              setGoogleClientId(id);
              saveLocal("zsi_google_client_id", id);
              // Publish as public config so every customer device gets
              // Continue with Google (owner-only on the server).
              api
                .saveGoogleClientId({ clientId: id, token: sessionToken || undefined })
                .then(() => queryClient.invalidateQueries({ queryKey: ["auth-config"] }))
                .catch(() => {});
            }}
            supabaseUrl={supabaseUrl}
            supabaseKey={supabaseKey}
            onSaveSupabase={(url, key) => {
              setSupabaseUrl(url);
              setSupabaseKey(key);
              const a = saveLocal("zsi_supabase_url", url);
              const b = saveLocal("zsi_supabase_anon_key", key);
              return a && b;
            }}
            onTestSupabase={(url, key) =>
              api.supabaseTest({ projectUrl: url, anonKey: key, token: sessionToken || undefined })
            }
            googleUser={googleUser}
            onGoogleUser={(user) => {
              if (!user) setSessionVerified(false);
              if (!user && sessionToken) {
                void api.logOut({ token: sessionToken }).catch(() => {});
                setSessionToken("");
                saveLocal("zsi_session_token", "");
              }
              setGoogleUser(user);
              saveLocal("zsi_google_user", user ? JSON.stringify(user) : "");
            }}
          />
        )}
      </main>

      <nav
        className="fixed inset-x-3 bottom-safe-offset-3 z-30 rounded-[24px] border border-[var(--border)] bg-[var(--surface)]/95 shadow-[var(--shadow-lift)] backdrop-blur-xl md:hidden"
        aria-label="Main"
      >
        <div className={`grid ${mobileNavItems.length >= 7 ? "grid-cols-7" : "grid-cols-6"} p-1.5`}>
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => navigate(item.page)}
                aria-current={page === item.page ? "page" : undefined}
                aria-label={item.label}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-[18px] px-0.5 py-2 text-[10px] font-bold leading-none ${
                  page === item.page ? "bg-[var(--accent)] text-white shadow-[var(--shadow-btn)]" : "text-[var(--dim)]"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                {item.page === "developers" ? "Dev" : item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

// Profile Settings toggles — every switch really applies and persists
// on this device: theme (light/dark/system), UI sounds, default
// emotion, autoplay of generated voice, and animations.
type Prefs = {
  theme: "system" | "light" | "dark";
  soundOn: boolean;
  defaultEmotion: Emotion;
  autoplay: boolean;
  animations: boolean;
};

function ToggleSwitch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="font-semibold">{label}</p>
        <p className="text-sm text-[var(--dim)]">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${checked ? "bg-[var(--accent)]" : "bg-[var(--surface2)] border border-[var(--border)]"}`}
      >
        <span
          className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? "left-7" : "left-1"}`}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}

function PreferencesCard({
  prefs,
  onPrefsChange,
}: {
  prefs: Prefs;
  onPrefsChange: (next: Partial<Prefs>) => void;
}) {
  return (
    <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-8">
      <h2 className="font-display text-xl font-bold">Settings</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">Changes apply instantly and stay saved on this device.</p>

      <p className="mt-5 text-sm font-semibold">Theme</p>
      <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Theme">
        {(
          [
            ["system", "System"],
            ["light", "Light"],
            ["dark", "Dark"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={prefs.theme === value}
            onClick={() => onPrefsChange({ theme: value })}
            className={`min-h-11 rounded-full px-3 py-2.5 text-sm font-bold ${
              prefs.theme === value
                ? "bg-[var(--accent)] text-white"
                : "border border-[var(--border)] text-[var(--dim)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-2 divide-y divide-[var(--border)]">
        <ToggleSwitch
          label="UI sounds"
          hint="Soft tap and success sounds."
          checked={prefs.soundOn}
          onChange={(next) => onPrefsChange({ soundOn: next })}
        />
        <ToggleSwitch
          label="Autoplay generated voice"
          hint="Play the voice as soon as it is ready."
          checked={prefs.autoplay}
          onChange={(next) => onPrefsChange({ autoplay: next })}
        />
        <ToggleSwitch
          label="Animations"
          hint="Waveform and motion effects."
          checked={prefs.animations}
          onChange={(next) => onPrefsChange({ animations: next })}
        />
      </div>

      <p className="mt-4 text-sm font-semibold">Default emotion</p>
      <div className="mt-1.5">
        <Dropdown
          label="Default emotion"
          value={prefs.defaultEmotion}
          options={SIMPLE_EMOTIONS.map((emo) => ({ value: emo.value, label: emo.label }))}
          onChange={(value) => onPrefsChange({ defaultEmotion: value as Emotion })}
        />
      </div>
      <p className="mt-1.5 text-xs text-[var(--dim)]">Used on the Speak page until you change it there.</p>
    </div>
  );
}

// Every inner page is its own screen with a back arrow at the top, so
// anyone can easily return to the page they came from.
function PageBackButton({ onBack }: { onBack: () => void }) {
  return (
    <button
      type="button"
      onClick={onBack}
      aria-label="Go back"
      className="flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-bold shadow-[var(--shadow-card)]"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
    </button>
  );
}

function HistoryList({
  title,
  items,
  empty,
  onDelete,
  onReuse,
}: {
  title: string;
  items: { id: string; source: "supabase" | "local"; text: string; meta: string }[];
  empty: string;
  onDelete: (item: { id: string; source: "supabase" | "local" }) => void;
  onReuse?: (text: string) => void;
}) {
  return (
    <div className="mt-8">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-[var(--border)] px-4 py-5 text-sm text-[var(--dim)]">
          {empty}
        </p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {items.map((item) => (
            <li
              key={`${item.source}-${item.id}`}
              className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3.5"
            >
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm leading-relaxed">{item.text}</p>
                <p className="mt-1 text-xs text-[var(--dim)]">{item.meta}</p>
              </div>
              {onReuse && (
                <button
                  type="button"
                  onClick={() => onReuse(item.text)}
                  className="shrink-0 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold"
                >
                  Reuse
                </button>
              )}
              <button
                type="button"
                onClick={() => onDelete(item)}
                aria-label="Delete history item"
                className="shrink-0 rounded-full border border-[var(--border)] p-2 text-[var(--dim)]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function WelcomePage({
  onBack,
  isOwner,
  selectedVoiceName,
  go,
  onWelcomeVoice,
  speaking,
  generating,
}: {
  onBack: () => void;
  isOwner: boolean;
  hasKey: boolean;
  selectedVoiceName: string;
  go: (page: Page) => void;
  onWelcomeVoice: () => void;
  speaking: boolean;
  generating: boolean;
}) {
  const pillars: { icon: typeof AudioLines; title: string; body: string; page: Page }[] = [
    { icon: AudioLines, title: "Speak", body: "Sonic 3.6 · 44 languages · Urdu included.", page: "tts" },
    { icon: Mic, title: "Listen", body: "Ink transcription · word timestamps.", page: "stt" },
    { icon: Library, title: "Voices", body: "500+ voices. Anuj first.", page: "voices" },
    ...(isOwner ? [{ icon: Code2, title: "Developers", body: "TypeScript + Python, ready to copy.", page: "developers" as Page }] : []),
  ];
  const steps: [string, string][] = [
    ["1 · Script", "Short sentences. Clean punctuation."],
    ["2 · Voice", "Hear 2–3 voices on your real script."],
    ["3 · Emotion", "EXCITED default · CALM fallback · SAD auto."],
    ["4 · Download", "Listen fully, then take the 48 kHz WAV."],
  ];
  return (
    <div className="pt-6 sm:pt-10">
      <div className="mb-5">
        <PageBackButton onBack={onBack} />
      </div>
      <section aria-label="Welcome" className="overflow-hidden rounded-[28px] bg-[#010101] p-6 text-white shadow-[var(--shadow-lift)] sm:p-10">
        <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold">
          <Compass className="h-3.5 w-3.5 text-[var(--beige)]" aria-hidden="true" />
          Guide
        </p>
        <h1 className="font-display mt-5 text-[40px] font-bold leading-[1.02] tracking-tight sm:text-6xl">
          Welcome to
          <span className="block text-[#6ea8ff]">ZSI Voice Studio</span>
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
          Urdu-first voice AI, with real emotion.
        </p>
        <Waveform active={speaking || generating} bars={40} />
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            onClick={onWelcomeVoice}
            disabled={generating}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3.5 font-display text-base font-bold text-white shadow-[var(--shadow-btn)] disabled:opacity-60"
          >
            <Play className="h-5 w-5" aria-hidden="true" />
            {generating ? "Generating…" : `Listen — ${selectedVoiceName.split("–")[0]?.trim() ?? selectedVoiceName}`}
          </button>
          <button
            type="button"
            onClick={() => go("tts")}
            className="flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-white/25 px-6 py-3.5 text-base font-semibold text-white"
          >
            Start <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        
      </section>

      <section aria-label="Studio" className="mt-10 grid gap-4 sm:grid-cols-2">
        {pillars.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.title}
              type="button"
              onClick={() => go(item.page)}
              className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 text-left shadow-[var(--shadow-card)]"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-gradient-to-br from-[#3b82f6] to-[var(--accent)] text-white shadow-[var(--shadow-btn)]">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="font-display mt-4 block text-xl font-bold">{item.title}</span>
              <span className="mt-1 block text-[15px] text-[var(--dim)]">{item.body}</span>
            </button>
          );
        })}
      </section>

      <section aria-label="Models" className="mt-10 grid gap-4 lg:grid-cols-2">
        <article className="rounded-[24px] bg-[var(--accent)] p-6 text-white shadow-[var(--shadow-lift)] sm:p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-white/70">Text to Speech</p>
          <h2 className="font-display mt-2 text-2xl font-bold">Sonic 3.6</h2>
          <p className="mt-2 text-[15px] text-white/90">~90ms first audio · 44 languages · 48 kHz.</p>
          <button type="button" onClick={() => go("tts")} className="mt-4 flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--beige)] px-5 py-2.5 font-bold text-[#050b1f]">
            Try it <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </article>
        <article className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--dim)]">Speech to Text</p>
          <h2 className="font-display mt-2 text-2xl font-bold">Ink</h2>
          <p className="mt-2 text-[15px] text-[var(--dim)]">~100 languages · turn detection · timestamps.</p>
          <button type="button" onClick={() => go("stt")} className="mt-4 flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2.5 font-bold text-white shadow-[var(--shadow-btn)]">
            Try it <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </article>
      </section>

      <section aria-label="How it works" className="mt-10">
        <h2 className="font-display text-[26px] font-bold tracking-tight sm:text-3xl">How it works</h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, body]) => (
            <li key={title} className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)]">
              <p className="font-display text-base font-bold">{title}</p>
              <p className="mt-1.5 text-[15px] text-[var(--dim)]">{body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-[var(--dim)]">
          Help:{" "}
          <a href="mailto:support@cartesia.ai" className="font-semibold text-[var(--accent-bright)]">support@cartesia.ai</a>
          {" · "}
          <a href="https://docs.cartesia.ai/get-started/overview" target="_blank" rel="noreferrer" className="font-semibold text-[var(--accent-bright)]">
            Cartesia guide
          </a>
        </p>
      </section>
    </div>
  );
}

function HomePage({
  isOwner,
  speaking,
  generating,
  selectedVoice,
  onDemo,
  onStop,
  go,
  setEmotionAndGo,
}: {
  isOwner: boolean;
  speaking: boolean;
  generating: boolean;
  hasKey: boolean;
  selectedVoice: Voice;
  onDemo: (text: string) => void;
  onStop: () => void;
  go: (page: Page) => void;
  setEmotionAndGo: (emotion: Emotion) => void;
}) {
  const [demoText, setDemoText] = useState("Why are the orders not coming in? Hear the real fix today — in just 60 seconds!");
  return (
    <div className="pt-10 sm:pt-16">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-bright)]" aria-hidden="true" />
            Sonic 3.6 · ZSI Growth
          </p>
          <h1 className="font-display mt-6 text-5xl font-bold leading-[0.98] tracking-tight sm:text-6xl lg:text-7xl">
            A voice they won't skip.
            <span className="block text-[var(--accent-bright)]">Urdu-first, with real emotion.</span>
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-[var(--dim)]">Write the script. Hear the studio voice. Drop it into your video.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => go("tts")}
              className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3.5 font-display shadow-[var(--shadow-btn)] text-base font-bold text-white"
            >
              <AudioLines className="h-5 w-5" /> Start Speaking
            </button>
            <button
              type="button"
              onClick={() => go("voices")}
              className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 py-3.5 font-semibold"
            >
              <Library className="h-5 w-5" /> Voice Library
            </button>
          </div>
          <div className="mt-8 grid max-w-lg grid-cols-3 gap-5 text-left">
            {[
              ["44 languages", "Urdu included"],
              ["500+ voices", "Live library"],
              ["48 kHz", "Max quality"],
            ].map(([value, label]) => (
              <div key={label}>
                <p className="font-display text-xl font-bold">{value}</p>
                <p className="text-xs text-[var(--dim)]">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[24px] border border-white/10 bg-[#010101] p-6 text-white shadow-[var(--shadow-lift)] sm:p-8">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Heart className="h-4 w-4 fill-red-500 text-red-500" aria-hidden="true" />
              {selectedVoice.name}
            </p>
            
          </div>
          <Waveform active={speaking || generating} bars={44} />
          <label htmlFor="demo-text" className="text-sm font-semibold">
            Try it
          </label>
          <textarea
            {...FIELDS.saveGeneration.text}
            id="demo-text"
            value={demoText}
            onChange={(e) => setDemoText(e.target.value.slice(0, 500))}
            rows={3}
            className="mt-2 w-full rounded-[16px] border border-white/15 bg-white/10 p-4 leading-relaxed text-white outline-none placeholder:text-white/50 focus:border-[#6ea8ff]"
          />
          <div className="mt-3 flex gap-3">
            <button
              type="button"
              onClick={() => onDemo(demoText)}
              disabled={generating}
              className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--accent)] px-5 py-3 font-display shadow-[var(--shadow-btn)] font-bold text-white disabled:opacity-60"
            >
              <Play className="h-5 w-5" /> {generating ? "Generating…" : "Play voice"}
            </button>
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop demo voice"
              className="flex items-center gap-2 rounded-full border border-white/20 px-4 py-3 font-semibold text-white"
            >
              <Pause className="h-4 w-4" /> Stop
            </button>
          </div>
          
        </div>
      </div>

      <section aria-label="Emotions" className="mt-16">
        <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">A voice for every moment</h2>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {SIMPLE_EMOTIONS.map((emo) => (
            <button
              key={emo.value}
              type="button"
              onClick={() => setEmotionAndGo(emo.value)}
              className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold"
            >
              {emo.label}
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Features" className="mt-16 grid gap-4 sm:grid-cols-3">
        {[
          { icon: AudioLines, title: "Speak", body: "Urdu · Roman Urdu · English.", page: "tts" as Page },
          { icon: Mic, title: "Listen", body: "Mic or file — transcript ready.", page: "stt" as Page },
          { icon: Library, title: "Voices", body: "Anuj first. 500+ voices.", page: "voices" as Page },
        ].map((feature) => {
          const Icon = feature.icon;
          return (
            <button
              key={feature.title}
              type="button"
              onClick={() => go(feature.page)}
              className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 text-left shadow-[var(--shadow-card)] sm:p-7"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-gradient-to-br from-[#3b82f6] to-[var(--accent)] text-white shadow-[var(--shadow-btn)]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display mt-4 block text-lg font-bold">{feature.title}</span>
              <span className="mt-1 block text-sm text-[var(--dim)]">{feature.body}</span>
            </button>
          );
        })}
      </section>

      <section aria-label="How it works" className="mt-20 rounded-[24px] bg-[var(--accent)] p-7 text-white shadow-[var(--shadow-lift)] sm:p-10">
        <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Three steps</h2>
        <ol className="mt-5 grid gap-5 sm:grid-cols-3">
          {[
            ["1 · Write", "Urdu, Roman Urdu, or English."],
            ["2 · Choose", "Voice + emotion."],
            ["3 · Download", "WAV, straight into your video."],
          ].map(([title, body]) => (
            <li key={title}>
              <p className="font-display font-bold">{title}</p>
              <p className="mt-1 text-sm leading-relaxed text-white/85">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <footer className="mt-12 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-6 text-sm text-[var(--dim)]">
        <StudioLogo size={28} />
        <span className="font-display font-bold text-[var(--text)]">ZSI Voice Studio</span>
        <span>by ZSI Growth</span>
        <span className="ml-auto flex gap-4">
          {isOwner && (
            <button type="button" onClick={() => go("developers")} className="font-semibold">Developers</button>
          )}
          <button type="button" onClick={() => go("settings")} className="font-semibold">Settings</button>
        </span>
      </footer>
    </div>
  );
}

function SttPage({
  onBack,
  apiKey,
  onSaveTranscript,
  historyItems,
  onDeleteTranscript,
}: {
  onBack: () => void;
  apiKey: string;
  onSaveTranscript: (text: string, language: string, engine: string) => void;
  historyItems: { id: string; source: "supabase" | "local"; text: string; meta: string }[];
  onDeleteTranscript: (item: { id: string; source: "supabase" | "local" }) => void;
}) {
  const [language, setLanguage] = useState("ur-PK");
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [transcribing, setTranscribing] = useState(false);
  const [wordTimestamps, setWordTimestamps] = useState<{ word: string; start: number; end: number }[]>([]);
  const [copied, setCopied] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const supported =
    typeof window !== "undefined" && Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition);
  const fullText = `${finalText} ${interim}`.trim();
  const wordCount = fullText ? fullText.split(/\s+/).length : 0;

  function startListening() {
    setError("");
    setNotice("");
    const Ctor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Ctor) {
      setError("Live mic is not available here. Open Chrome or upload an audio file.");
      return;
    }
    const recognition = new Ctor();
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let interimChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (!result) continue;
        const transcript = result[0].transcript;
        if (result.isFinal) {
          setFinalText((prev) => `${prev} ${transcript}`.trim());
        } else {
          interimChunk += transcript;
        }
      }
      setInterim(interimChunk);
    };
    recognition.onerror = (event) => {
      setListening(false);
      setError(
        event.error === "not-allowed"
          ? "Microphone permission was denied. Allow the microphone in your browser and try again."
          : `Speech recognition error: ${event.error}`,
      );
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setError("The mic could not start. Please try again.");
    }
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setListening(false);
    setInterim("");
  }

  async function transcribeFile(file: File) {
    setError("");
    setNotice("");
    if (!apiKey) {
      setError("File transcription runs on the owner device. The mic works here.");
      return;
    }
    setTranscribing(true);
    try {
      const data = await api.cartesiaStt({
        apiKey,
        fileBase64: await fileToBase64(file),
        mimeType: file.type || "audio/wav",
        fileName: file.name,
        language: language.startsWith("ur") ? "ur" : language.startsWith("hi") ? "hi" : "en",
      });
      setWordTimestamps(data.words);
      const text = data.text.trim();
      if (!text) throw new Error("The transcript came back empty — check that the audio is clear.");
      setFinalText((prev) => `${prev} ${text}`.trim());
      setNotice("Transcript ready.");
      onSaveTranscript(text, language, "Ink (Cartesia)");
    } catch (err) {
      setError(friendlyVoiceError(err));
    } finally {
      setTranscribing(false);
    }
  }

  function downloadTranscript() {
    const blob = new Blob([fullText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "zsi-transcript.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section aria-label="Speech to Text studio" className="pt-6 sm:pt-10">
      <PageBackButton onBack={onBack} />
      <h1 className="font-display mt-5 text-4xl font-bold tracking-tight sm:text-5xl">Listen</h1>
      <p className="mt-2 text-[var(--dim)]">Speak. Your words write themselves.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-7">
          <div className="flex items-center justify-end">
            <span className="text-xs text-[var(--dim)]">{wordCount} words</span>
          </div>

          <Waveform active={listening} />

          <div
            className="min-h-40 rounded-[16px] border border-[var(--border)] bg-[var(--bg)] p-5 leading-relaxed"
            aria-live="polite"
            aria-label="Live transcript"
          >
            {fullText ? (
              <p>
                {finalText} <span className="text-[var(--dim)]">{interim}</span>
              </p>
            ) : (
              <p className="text-[var(--dim)]">
                {listening
                  ? "Listening… start speaking."
                  : "Tap the mic and start speaking."}
              </p>
            )}
          </div>

          {wordTimestamps.length > 0 && (
            <div className="mt-3 rounded-[16px] bg-[var(--surface2)] p-4" aria-label="Word timestamps">
              <p className="text-xs font-bold uppercase tracking-wide text-[var(--dim)]">Word timestamps</p>
              <p className="mt-2 flex flex-wrap gap-1.5 text-sm">
                {wordTimestamps.slice(0, 60).map((w, i) => (
                  <span key={i} className="rounded-full bg-[var(--surface)] px-2.5 py-1">
                    {w.word} <span className="text-xs text-[var(--dim)]">{w.start.toFixed(2)}s</span>
                  </span>
                ))}
              </p>
            </div>
          )}
          {notice && (
            <p className="mt-3 rounded-xl border border-[var(--border)] px-3.5 py-2.5 text-sm" role="status">
              {notice}
            </p>
          )}
          {error && (
            <p className="mt-3 rounded-xl bg-red-500/15 px-3.5 py-2.5 text-sm text-red-300" role="alert">
              {error}
            </p>
          )}
          {!supported && (
            <p className="mt-3 rounded-xl bg-[var(--beige)] px-3.5 py-2.5 text-sm font-medium text-[#050b1f]">Live mic is not available here — upload a file or open Chrome.</p>
          )}

          <div className="mt-4 flex flex-wrap gap-3">
            {listening ? (
              <button
                type="button"
                onClick={stopListening}
                className="flex items-center gap-2 rounded-full bg-red-600 px-6 py-3 font-display font-bold text-white"
              >
                <Square className="h-4 w-4" /> Stop listening
              </button>
            ) : (
              <button
                type="button"
                onClick={startListening}
                className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-6 py-3 font-display shadow-[var(--shadow-btn)] font-bold text-white"
              >
                <Mic className="h-5 w-5" /> Start mic
              </button>
            )}
            <button
              type="button"
              disabled={!fullText}
              onClick={async () => {
                await navigator.clipboard.writeText(fullText).catch(() => {});
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1800);
              }}
              className="flex items-center gap-2 rounded-full border border-[var(--border)] px-5 py-3 font-semibold disabled:opacity-50"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              disabled={!fullText}
              onClick={downloadTranscript}
              className="flex items-center gap-2 rounded-full border border-[var(--border)] px-5 py-3 font-semibold disabled:opacity-50"
            >
              <Download className="h-4 w-4" /> Download .txt
            </button>
            <button
              type="button"
              disabled={!finalText.trim()}
              onClick={() => {
                onSaveTranscript(finalText.trim(), language, "Browser voice");
                setNotice("Saved.");
              }}
              className="flex items-center gap-2 rounded-full bg-[var(--beige)] px-5 py-3 font-semibold text-[#050b1f] disabled:opacity-50"
            >
              <BookOpen className="h-4 w-4" /> Save transcript
            </button>
            <button
              type="button"
              onClick={() => {
                setFinalText("");
                setInterim("");
              }}
              className="rounded-full px-4 py-3 font-semibold text-[var(--dim)]"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-7">
            <p className="text-sm font-semibold">
              Language
            </p>
            <div className="mt-1.5">
              <Dropdown
                label="Language"
                value={language}
                options={[
                  { value: "ur-PK", label: "Urdu" },
                  { value: "en-US", label: "English (US)" },
                  { value: "en-GB", label: "English (UK)" },
                  { value: "hi-IN", label: "Hindi / Roman mix" },
                ]}
                onChange={setLanguage}
              />
            </div>
            
          </div>

          <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-7">
            <h2 className="font-display text-lg font-bold">Audio file</h2>
            <p className="mt-1.5 text-sm text-[var(--dim)]">WAV · MP3 · M4A · WebM — Ink transcript.</p>
            <label
              htmlFor="stt-file"
              className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-full border border-dashed border-[var(--border)] px-5 py-3.5 font-semibold"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {transcribing ? "Transcribing…" : "Upload audio file"}
            </label>
            <input
              id="stt-file"
              type="file"
              accept="audio/*,.wav,.mp3,.m4a,.webm,.ogg,.flac"
              className="sr-only"
              disabled={transcribing}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void transcribeFile(file);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      </div>

      <HistoryList
        title="History"
        items={historyItems}
        empty="Nothing here yet. Speak or upload a file."
        onDelete={onDeleteTranscript}
      />
    </section>
  );
}

function VoicesPage({
  onBack,
  apiKey,
  accountVoices,
  selectedVoice,
  onLoadAccountVoices,
  onSelect,
  onPreview,
}: {
  onBack: () => void;
  apiKey: string;
  accountVoices: Voice[];
  selectedVoice: Voice;
  onLoadAccountVoices: () => Promise<number>;
  onSelect: (voice: Voice) => void;
  onPreview: (voice: Voice) => void;
}) {
  const [query, setQuery] = useState("");
  const [languageFilter, setLanguageFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [emotionFilter, setEmotionFilter] = useState("all");
  const [styleFilter, setStyleFilter] = useState("All");
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const source = accountVoices.length > 0 ? accountVoices : PREVIEW_VOICES;
  const filtered = source.filter((voice) => {
    const matchesQuery =
      !query ||
      `${voice.name} ${voice.language} ${voice.description}`.toLowerCase().includes(query.toLowerCase());
    const matchesLanguage = voiceMatchesLanguage(voice, languageFilter);
    const matchesGender = genderFilter === "all" || voice.gender.toLowerCase() === genderFilter;
    const matchesEmotion = emotionFilter === "all" || voice.emotion === emotionFilter;
    const matchesStyle =
      styleFilter === "All" ||
      (voice.tags ?? []).some((t) => t.toLowerCase() === styleFilter.toLowerCase()) ||
      `${voice.name} ${voice.description}`.toLowerCase().includes(styleFilter.toLowerCase());
    return matchesQuery && matchesLanguage && matchesGender && matchesEmotion && matchesStyle;
  });

  return (
    <section aria-label="Voice Library" className="pt-6 sm:pt-10">
      <PageBackButton onBack={onBack} />
      <h1 className="font-display mt-5 text-4xl font-bold tracking-tight sm:text-5xl">Voices</h1>
      <p className="mt-2 text-[var(--dim)]">Anuj first — the owner's favourite.</p>

      <div className="mt-6 flex flex-col gap-3 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] sm:p-7">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-w-52 flex-1 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2.5">
            <Search className="h-4 w-4 shrink-0 text-[var(--dim)]" aria-hidden="true" />
            <input
              aria-label="Search voices"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search voices…"
              className="w-full bg-transparent outline-none"
            />
          </label>
          {apiKey ? (
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                setError("");
                setNotice("");
                try {
                  const count = await onLoadAccountVoices();
                  setNotice(`${count} voices loaded.`);
                } catch (err) {
                  setError(friendlyVoiceError(err));
                } finally {
                  setLoading(false);
                }
              }}
              className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-white shadow-[var(--shadow-btn)] disabled:opacity-60"
            >
              {loading ? "Loading…" : "Refresh voices"}
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <div>
            <p className="mb-1 text-xs font-semibold">Language</p>
            <Dropdown
              label="Filter by language"
              value={languageFilter}
              options={[
                { value: "all", label: "All" },
                { value: "urdu", label: "Urdu" },
                { value: "english", label: "English" },
                { value: "roman", label: "Roman Urdu" },
                { value: "hindi", label: "Hindi" },
              ]}
              onChange={setLanguageFilter}
            />
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold">Gender</p>
            <Dropdown
              label="Filter by gender"
              value={genderFilter}
              options={[
                { value: "all", label: "All" },
                { value: "male", label: "Male" },
                { value: "female", label: "Female" },
              ]}
              onChange={setGenderFilter}
            />
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold">Emotion</p>
            <Dropdown
              label="Filter by emotion"
              value={emotionFilter}
              options={[
                { value: "all", label: "All" },
                ...SIMPLE_EMOTIONS.map((emo) => ({ value: emo.value, label: emo.label })),
              ]}
              onChange={setEmotionFilter}
            />
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold">Style</p>
            <Dropdown
              label="Filter by style"
              value={styleFilter}
              options={VOICE_STYLES.map((style) => ({ value: style, label: style }))}
              onChange={setStyleFilter}
            />
          </div>
        </div>
        <p className="text-xs font-semibold text-[var(--dim)]" role="status">
          {filtered.length} {filtered.length === 1 ? "voice" : "voices"}
          {accountVoices.length > 0
            ? " · Preview plays each voice's own sample."
            : " · Preview samples load with the live voice library."}
        </p>
        {notice && (
          <p className="rounded-xl border border-[var(--border)] px-3.5 py-2.5 text-sm" role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className="rounded-xl bg-red-500/15 px-3.5 py-2.5 text-sm font-semibold text-red-700 dark:text-red-300" role="alert">
            {error}
          </p>
        )}
      </div>

      {filtered.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-[var(--border)] px-4 py-8 text-center text-[var(--dim)]">
          No voices found for these filters. Try All languages.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((voice) => {
            const isSelected = selectedVoice.name === voice.name && selectedVoice.id === voice.id;
            return (
              <li
                key={`${voice.name}-${voice.id ?? "preview"}`}
                className={`flex flex-col rounded-[20px] border p-6 shadow-[var(--shadow-card)] sm:p-7 ${
                  voice.favourite
                    ? "border-transparent bg-gradient-to-br from-[#1a63e8] to-[var(--accent)] text-white shadow-[var(--shadow-lift)]"
                    : "border-[var(--border)] bg-[var(--surface)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                      voice.favourite ? "bg-white/20 text-white" : "bg-[var(--surface2)] text-[var(--accent-bright)]"
                    }`}
                  >
                    <Volume2 className="h-5 w-5" aria-hidden="true" />
                  </span>
                  {voice.favourite && <Heart className="h-5 w-5 fill-red-500 text-red-500" aria-label="Owner favourite" />}
                  
                </div>
                <h2 className="font-display mt-3.5 text-lg font-bold leading-snug">{voice.name}{voice.tagline ? <span className="font-normal opacity-70"> — {voice.tagline}</span> : null}</h2>
                
                <p className={`mt-2 line-clamp-2 flex-1 text-sm leading-relaxed ${voice.favourite ? "text-white/90" : "text-[var(--dim)]"}`}>
                  {voice.description || "Sonic 3.6 ready."}
                </p>
                
                <div className="mt-4 flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => onPreview(voice)}
                    aria-label={`Preview ${voice.name}`}
                    className={`flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-full px-4 py-3 text-[15px] font-bold ${
                      voice.favourite
                        ? "bg-white/15 text-white"
                        : "border border-[var(--border)]"
                    }`}
                  >
                    <Play className="h-5 w-5" /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelect(voice)}
                    className={`min-h-[52px] flex-1 rounded-full px-4 py-3 text-[15px] font-bold ${
                      voice.favourite
                        ? "bg-[var(--beige)] text-[#050b1f]"
                        : "bg-[var(--accent)] text-white"
                    }`}
                  >
                    {isSelected ? "Selected" : "Use voice"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      
    </section>
  );
}

function CodeBlock({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="overflow-hidden rounded-[20px] border shadow-[var(--shadow-card)] border-[var(--border)] bg-[#050b1f]">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
        <span className="text-sm font-semibold text-white">{title}</span>
        <button
          type="button"
          aria-label={`Copy ${title} code`}
          onClick={async () => {
            await navigator.clipboard.writeText(code).catch(() => {});
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
          }}
          className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-[13px] leading-relaxed text-[#c9dcff]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function DevelopersPage({
  onBack,
  voiceId,
  voiceName,
  emotion,
  speed,
  volume,
  sampleRate,
}: {
  onBack: () => void;
  voiceId: string | null;
  voiceName: string;
  emotion: Emotion;
  speed: number;
  volume: number;
  sampleRate: number;
}) {
  const voicePlaceholder = voiceId ?? "YOUR_VOICE_ID_FROM_LIBRARY";
  const tsCode = `// ZSI Voice Studio — TypeScript integration (Sonic 3.6)
// Voice: ${voiceName}
const response = await fetch("https://api.cartesia.ai/tts/bytes", {
  method: "POST",
  headers: {
    "X-API-Key": process.env.CARTESIA_API_KEY!,
    "Cartesia-Version": "2026-08-14",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model_id: "sonic-3.6",
    transcript: "Welcome to ZSI Growth!",
    voice: { mode: "id", id: "${voicePlaceholder}" },
    language: "ur",
    generation_config: {
      emotion: "${emotion}", // excited | calm | sad | content | angry | scared | neutral
      speed: ${speed.toFixed(2)},    // 0.6 – 1.5
      volume: ${volume.toFixed(2)},   // 0.5 – 2.0
    },
    output_format: {
      container: "wav",
      encoding: "pcm_s16le",
      sample_rate: ${sampleRate}, // max 48000 — 180 kHz is not supported by the API
    },
  }),
});

const audio = await response.blob(); // WAV file — play or download it`;

  const pyCode = `# ZSI Voice Studio — Python integration (Sonic 3.6)
# Voice: ${voiceName}
import os
import requests

response = requests.post(
    "https://api.cartesia.ai/tts/bytes",
    headers={
        "X-API-Key": os.environ["CARTESIA_API_KEY"],
        "Cartesia-Version": "2026-08-14",
    },
    json={
        "model_id": "sonic-3.6",
        "transcript": "Welcome to ZSI Growth!",
        "voice": {"mode": "id", "id": "${voicePlaceholder}"},
        "language": "ur",
        "generation_config": {
            "emotion": "${emotion}",
            "speed": ${speed.toFixed(2)},
            "volume": ${volume.toFixed(2)},
        },
        "output_format": {
            "container": "wav",
            "encoding": "pcm_s16le",
            "sample_rate": ${sampleRate},  # max 48000
        },
    },
)
response.raise_for_status()
open("zsi-voice.wav", "wb").write(response.content)`;

  const sttCode = `// Speech to Text — Cartesia Ink (batch file transcription)
const form = new FormData();
form.append("file", audioFile);        // WAV / MP3 / M4A / WebM
form.append("model", "ink-whisper");
form.append("language", "ur");         // always pass this; the default is "en"

const res = await fetch("https://api.cartesia.ai/stt", {
  method: "POST",
  headers: {
    "X-API-Key": process.env.CARTESIA_API_KEY!,
    "Cartesia-Version": "2026-08-14",
  },
  body: form,
});
const { text } = await res.json();
console.log(text);`;

  const streamCode = `// Streaming TTS — audio chunks + word/phoneme timestamps (SSE)
const res = await fetch("https://api.cartesia.ai/tts/sse", {
  method: "POST",
  headers: {
    "X-API-Key": process.env.CARTESIA_API_KEY!,
    "Cartesia-Version": "2026-08-14",
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    model_id: "sonic-3.6",
    transcript: "Streaming voice, with word-by-word timestamps.",
    voice: { mode: "id", id: "${voicePlaceholder}" },
    language: "ur",
    generation_config: { emotion: "${emotion}", speed: ${speed.toFixed(2)}, volume: ${volume.toFixed(2)} },
    output_format: { container: "raw", encoding: "pcm_s16le", sample_rate: ${sampleRate} },
    add_timestamps: true,          // word-level timing
    add_phoneme_timestamps: true,  // phoneme-level timing
    // pronunciation_dict_id: "YOUR_DICT_ID",
  }),
});
// Each SSE frame: { type: "chunk" | "timestamps" | "done", data: ... }`;

  const voicesCode = `// Voice Library — every voice on the account (500+ preset + your own)
const res = await fetch(
  "https://api.cartesia.ai/voices?limit=100&expand[]=preview_file_url",
  { headers: { "X-API-Key": process.env.CARTESIA_API_KEY!, "Cartesia-Version": "2026-08-14" } },
);
const { data: voices, has_more } = await res.json();
// Filter: ?q=anuj  ?gender=feminine  ?language=ur  ?is_owner=true
// Each voice: id, name, tagline, description, language, gender, preview_file_url`;

  return (
    <section aria-label="Developer integration" className="pt-6 sm:pt-10">
      <PageBackButton onBack={onBack} />
      <h1 className="font-display mt-5 text-4xl font-bold tracking-tight sm:text-5xl">Developers</h1>
      <p className="mt-2 text-[var(--dim)]">With your current settings — copy, paste, ship.</p>
      <div className="mt-6 space-y-6">
        <CodeBlock title="TypeScript — Text to Speech (Sonic 3.6)" code={tsCode} />
        <CodeBlock title="Python — Text to Speech (Sonic 3.6)" code={pyCode} />
        <CodeBlock title="TypeScript — Speech to Text (Ink)" code={sttCode} />
        <CodeBlock title="TypeScript — Streaming TTS (SSE) + timestamps" code={streamCode} />
        <CodeBlock title="TypeScript — List voices (500+ library)" code={voicesCode} />
      </div>
      </section>
  );
}

const SUPABASE_SQL = `-- ZSI Voice Studio history tables (own-row RLS: each customer sees
-- only their own rows; anon gets no access at all)
-- Run once in Supabase Dashboard > SQL Editor
create table if not exists public.voice_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null,
  emotion text not null default '',
  voice_name text not null default '',
  language text not null default '',
  engine text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists public.voice_transcripts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text text not null,
  language text not null default '',
  engine text not null default '',
  created_at timestamptz not null default now()
);
alter table public.voice_generations enable row level security;
alter table public.voice_transcripts enable row level security;
drop policy if exists "own generations" on public.voice_generations;
create policy "own generations" on public.voice_generations
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists "own transcripts" on public.voice_transcripts;
create policy "own transcripts" on public.voice_transcripts
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
revoke all on public.voice_generations from anon;
revoke all on public.voice_transcripts from anon;
grant select, insert, delete on public.voice_generations to authenticated;
grant select, insert, delete on public.voice_transcripts to authenticated;`;

// Separate Profile page (header avatar opens this — not Settings):
// change name, change email (confirmation link), change/set password,
// working Settings toggles, and Sign out at the very end.
function ProfilePage({
  onBack,
  user,
  token,
  prefs,
  onPrefsChange,
  onUserUpdated,
  onSignOut,
}: {
  onBack: () => void;
  user: GoogleUser;
  token: string;
  prefs: Prefs;
  onPrefsChange: (next: Partial<Prefs>) => void;
  onUserUpdated: (user: GoogleUser) => void;
  onSignOut: () => void;
}) {
  const [nameDraft, setNameDraft] = useState(user.name);
  const [emailDraft, setEmailDraft] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const hasPassword = (user.provider ?? "").includes("email");
  const isOwnerAccount = user.owner === true;

  async function run(kind: string, action: () => Promise<string>) {
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      setNotice(await action());
      playUiSound("success");
    } catch (err) {
      playUiSound("error");
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy("");
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3.5 outline-none focus:border-[var(--accent-bright)]";
  const saveClass =
    "mt-3 rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-white shadow-[var(--shadow-btn)] disabled:opacity-50";
  const cardClass =
    "rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-8";

  return (
    <section aria-label="Profile" className="pt-6 sm:pt-10">
      <PageBackButton onBack={onBack} />
      <div className="mt-5 flex items-center gap-4">
        {user.picture ? (
          <img src={user.picture} alt="" className="h-16 w-16 rounded-full" />
        ) : (
          <span className="font-display flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent)] text-2xl font-bold text-white" aria-hidden="true">
            {(user.name.trim()[0] ?? "Z").toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="font-display truncate text-3xl font-bold tracking-tight sm:text-4xl">{user.name}</h1>
          <p className="truncate text-[var(--dim)]">{user.email}</p>
        </div>
      </div>

      {notice && (
        <p className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="mt-5 rounded-2xl border border-red-600/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700 dark:text-red-300" role="alert">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className={cardClass}>
          <h2 className="font-display text-xl font-bold">Name</h2>
          <label htmlFor="profile-name" className="mt-4 block text-sm font-semibold">
            Display name
          </label>
          <input
            {...FIELDS.updateProfileName.name}
            id="profile-name"
            type="text"
            autoComplete="name"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            className={inputClass}
          />
          <button
            type="button"
            disabled={busy !== "" || nameDraft.trim().length < 2 || nameDraft.trim() === user.name}
            onClick={() =>
              void run("name", async () => {
                const result = await api.updateProfileName({ token, name: nameDraft.trim() });
                onUserUpdated(result.user);
                return "Name updated.";
              })
            }
            className={saveClass}
          >
            {busy === "name" ? "Saving…" : "Save name"}
          </button>
        </div>

        <div className={cardClass}>
          <h2 className="font-display text-xl font-bold">Email</h2>
          {isOwnerAccount ? (
            <p className="mt-3 text-sm text-[var(--dim)]">
              Owner account — this Google email stays as it is, so owner controls keep working.
            </p>
          ) : (
            <>
              <label htmlFor="profile-email" className="mt-4 block text-sm font-semibold">
                New email
              </label>
              <input
                {...FIELDS.changeEmail.email}
                id="profile-email"
                type="email"
                autoComplete="email"
                value={emailDraft}
                onChange={(e) => setEmailDraft(e.target.value)}
                placeholder="you@gmail.com"
                className={inputClass}
              />
              <p className="mt-1.5 text-xs text-[var(--dim)]">
                A confirmation link goes to the new email. Your email changes only after you click it.
              </p>
              <button
                type="button"
                disabled={busy !== "" || !emailDraft.trim()}
                onClick={() =>
                  void run("email", async () => {
                    const result = await api.changeEmail({ token, email: emailDraft.trim() });
                    setEmailDraft("");
                    return result.message;
                  })
                }
                className={saveClass}
              >
                {busy === "email" ? "Sending…" : "Change email"}
              </button>
            </>
          )}
        </div>

        <div className={cardClass}>
          <h2 className="font-display text-xl font-bold">{hasPassword ? "Password" : "Set a password"}</h2>
          {isOwnerAccount ? (
            <p className="mt-3 text-sm text-[var(--dim)]">
              Owner account signs in with Google only — no password is set for it.
            </p>
          ) : (
            <>
              {!hasPassword && (
                <p className="mt-3 text-sm text-[var(--dim)]">
                  You log in with Google. Set a password to also log in with email + password.
                </p>
              )}
              {hasPassword && (
                <>
                  <label htmlFor="profile-current-password" className="mt-4 block text-sm font-semibold">
                    Current password
                  </label>
                  <input
                    {...FIELDS.changePassword.currentPassword}
                    id="profile-current-password"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className={inputClass}
                  />
                </>
              )}
              <label htmlFor="profile-new-password" className="mt-4 block text-sm font-semibold">
                New password
              </label>
              <input
                {...FIELDS.changePassword.newPassword}
                id="profile-new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className={inputClass}
              />
              <button
                type="button"
                disabled={busy !== "" || newPassword.length < 6 || (hasPassword && !currentPassword)}
                onClick={() =>
                  void run("password", async () => {
                    const result = await api.changePassword({
                      token,
                      currentPassword: hasPassword ? currentPassword : undefined,
                      newPassword,
                    });
                    setCurrentPassword("");
                    setNewPassword("");
                    return result.message;
                  })
                }
                className={saveClass}
              >
                {busy === "password" ? "Saving…" : hasPassword ? "Change password" : "Set password"}
              </button>
            </>
          )}
        </div>

        <PreferencesCard prefs={prefs} onPrefsChange={onPrefsChange} />
      </div>

      <div className="mt-10 border-t border-[var(--border)] pt-6">
        <button
          type="button"
          onClick={onSignOut}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-red-600/40 bg-red-500/10 px-6 py-3.5 font-bold text-red-700 dark:text-red-300 sm:w-auto sm:min-w-60"
        >
          <LogOut className="h-5 w-5" aria-hidden="true" /> Sign out
        </button>
        <p className="mt-2.5 text-xs text-[var(--dim)]">Signed in as {user.email}</p>
      </div>
    </section>
  );
}

function SettingsPage({
  onBack,
  prefs,
  onPrefsChange,
  onOpenProfile,
  isOwner,
  apiKey,
  onSaveKey,
  onTestKey,
  googleClientId,
  onSaveGoogleClientId,
  supabaseUrl,
  supabaseKey,
  onSaveSupabase,
  onTestSupabase,
  googleUser,
  onGoogleUser,
}: {
  onBack: () => void;
  prefs: Prefs;
  onPrefsChange: (next: Partial<Prefs>) => void;
  onOpenProfile: () => void;
  isOwner: boolean;
  apiKey: string;
  onSaveKey: (key: string) => boolean;
  onTestKey: (key: string) => Promise<number>;
  googleClientId: string;
  onSaveGoogleClientId: (id: string) => void;
  supabaseUrl: string;
  supabaseKey: string;
  onSaveSupabase: (url: string, key: string) => boolean;
  onTestSupabase: (url: string, key: string) => Promise<{ generationsTable: boolean; transcriptsTable: boolean }>;
  googleUser: GoogleUser | null;
  onGoogleUser: (user: GoogleUser | null) => void;
}) {
  const [keyDraft, setKeyDraft] = useState("");
  const [clientIdDraft, setClientIdDraft] = useState(""); // filled only for the owner session (effect below)
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [testing, setTesting] = useState(false);
  const [supaUrlDraft, setSupaUrlDraft] = useState(""); // filled only for the owner session (effect below)
  const [supaKeyDraft, setSupaKeyDraft] = useState("");
  const [supaTesting, setSupaTesting] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);
  // Owner controls render ONLY for the owner's verified session
  // (isOwner). Config values are blanked for everyone else, so a
  // customer/non-owner never sees the Google Client ID, Supabase
  // URL/key, Cartesia key field, or any API-connected status text.
  const ownerApiKey = isOwner ? apiKey : "";
  const ownerGoogleClientId = isOwner ? googleClientId : "";
  const ownerSupabaseUrl = isOwner ? supabaseUrl : "";
  const ownerSupabaseKey = isOwner ? supabaseKey : "";
  useEffect(() => {
    if (!isOwner) return;
    setClientIdDraft(googleClientId);
    setSupaUrlDraft(supabaseUrl);
  }, [isOwner, googleClientId, supabaseUrl]);

  return (
    <section aria-label="Settings" className="pt-6 sm:pt-10">
      <PageBackButton onBack={onBack} />
      <h1 className="font-display mt-5 text-4xl font-bold tracking-tight sm:text-5xl">Settings</h1>
      <p className="mt-2 text-[var(--dim)]">{isOwner ? "Owner controls." : "Your account."}</p>

      {notice && (
        <p className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p
          className="mt-5 rounded-2xl border border-red-600/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700 dark:text-red-300"
          role="alert"
        >
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <PreferencesCard prefs={prefs} onPrefsChange={onPrefsChange} />
        {isOwner && (
        <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-8">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold">
            <KeyRound className="h-5 w-5 text-[var(--accent-bright)]" aria-hidden="true" /> Cartesia API
          </h2>
          {isOwner && (
            <>
              <label htmlFor="api-key" className="mt-4 block text-sm font-semibold">
                Paste API key
              </label>
              <input
                id="api-key"
                type="password"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="sk_car_…"
                className="mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3.5 outline-none focus:border-[var(--accent-bright)]"
              />
              <p className="mt-1.5 text-xs text-[var(--dim)]">The key is saved only on this device.</p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={!keyDraft.trim() || testing}
                  onClick={async () => {
                    const key = sanitizeApiKey(keyDraft);
                    if (!key) {
                      setError("Paste your API key first, then tap Save.");
                      return;
                    }
                    setTesting(true);
                    setError("");
                    setNotice("");
                    // Save FIRST, test after. A failed test must never throw
                    // away a key the owner just pasted.
                    const persisted = onSaveKey(key);
                    setKeyDraft("");
                    const storageNote = persisted
                      ? ""
                      : " Note: this browser did not save storage, so the key is active for this session only — paste it again when you reopen the page.";
                    try {
                      const count = await onTestKey(key);
                      setNotice(
                        persisted
                          ? `Saved — ${count} voices found.`
                          : `Saved — ${count} voices found.${storageNote}`,
                      );
                    } catch (err) {
                      setError(
                        `${persisted ? "Your key is saved" : "Your key is active for this session"}, but the test has not passed yet: ${
                          err instanceof Error ? err.message : "network error"
                        } Check your connection and reload from the Voice Library, or paste the correct key and tap Save again.${storageNote}`,
                      );
                    } finally {
                      setTesting(false);
                    }
                  }}
                  className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-white shadow-[var(--shadow-btn)] disabled:opacity-50"
                >
                  {testing ? "Saving + testing…" : "Save & test key"}
                </button>
                {ownerApiKey && (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveKey("");
                      setNotice("Key removed.");
                    }}
                    className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold"
                  >
                    Remove key
                  </button>
                )}
              </div>
            </>
          )}
        </div>
        )}

        <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-8">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white font-bold text-[#050b1f]" aria-hidden="true">
              G
            </span>
            Account
          </h2>
          {googleUser ? (
            <div className="mt-4">
              <div className="flex items-center gap-3 rounded-2xl bg-[var(--surface2)] px-4 py-3.5">
                {googleUser.picture && <img src={googleUser.picture} alt="" className="h-11 w-11 rounded-full" />}
                <div className="min-w-0">
                  <p className="truncate font-semibold">{googleUser.name}</p>
                  <p className="truncate text-sm text-[var(--dim)]">{googleUser.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenProfile}
                className="mt-3 rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold"
              >
                Open profile
              </button>
            </div>
          ) : (
            <p className="mt-4 text-sm text-[var(--dim)]">Sign in to see your account.</p>
          )}

          {isOwner && (
            <>
              <label htmlFor="google-client-id" className="mt-5 block text-sm font-semibold">
                Google OAuth Client ID
              </label>
              <input
                id="google-client-id"
                type="text"
                autoComplete="off"
                value={clientIdDraft}
                onChange={(e) => setClientIdDraft(e.target.value)}
                placeholder="1234567890-abc….apps.googleusercontent.com"
                className="mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3.5 outline-none focus:border-[var(--accent-bright)]"
              />
              <div className="mt-3 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={!clientIdDraft.trim()}
                  onClick={() => {
                    onSaveGoogleClientId(clientIdDraft.trim());
                    setNotice("Client ID saved.");
                  }}
                  className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-white shadow-[var(--shadow-btn)] disabled:opacity-50"
                >
                  Save Client ID
                </button>
                {ownerGoogleClientId && (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveGoogleClientId("");
                      setClientIdDraft("");
                      setNotice("Client ID removed.");
                    }}
                    className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold"
                  >
                    Remove
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {isOwner && (
        <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-card)] sm:p-8 lg:col-span-2">
          <h2 className="font-display flex items-center gap-2 text-xl font-bold">
            <Database className="h-5 w-5 text-[var(--accent-bright)]" aria-hidden="true" /> Supabase
          </h2>
          {isOwner && (
            <>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="supabase-url" className="block text-sm font-semibold">
                    Project URL
                  </label>
                  <input
                    id="supabase-url"
                    type="url"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={supaUrlDraft}
                    onChange={(e) => setSupaUrlDraft(e.target.value)}
                    placeholder="https://abcdefgh.supabase.co"
                    className="mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3.5 outline-none focus:border-[var(--accent-bright)]"
                  />
                </div>
                <div>
                  <label htmlFor="supabase-anon-key" className="block text-sm font-semibold">
                    Anon (public) key
                  </label>
                  <input
                    id="supabase-anon-key"
                    type="password"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={supaKeyDraft}
                    onChange={(e) => setSupaKeyDraft(e.target.value)}
                    placeholder={ownerSupabaseKey ? "Saved — paste a new one to change it" : "eyJhbGciOi…"}
                    className="mt-1.5 w-full rounded-[14px] border border-[var(--border)] bg-[var(--bg)] px-4 py-3.5 outline-none focus:border-[var(--accent-bright)]"
                  />
                </div>
              </div>
              <p className="mt-1.5 text-xs text-[var(--dim)]">
                Find these in Supabase Dashboard → Project Settings → API. Anon key only — never service_role.
                Both are saved only on this device.
              </p>
              <div className="mt-3 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={supaTesting || !supaUrlDraft.trim() || (!supaKeyDraft.trim() && !ownerSupabaseKey)}
                  onClick={async () => {
                    const url = supaUrlDraft.trim().replace(/\/$/, "");
                    const key = sanitizeApiKey(supaKeyDraft) || ownerSupabaseKey;
                    setSupaTesting(true);
                    setError("");
                    setNotice("");
                    const persisted = onSaveSupabase(url, key);
                    setSupaKeyDraft("");
                    try {
                      const result = await onTestSupabase(url, key);
                      if (result.generationsTable && result.transcriptsTable) {
                        setNotice("Supabase is ready — history will now save there.");
                      } else {
                        setError(
                          "Supabase is saved, but the history tables were not found yet. Copy the SQL below, run it once in the Supabase Dashboard SQL Editor, then tap Save & test again.",
                        );
                      }
                      if (!persisted) {
                        setError("This browser did not save storage — Supabase is active for this session only.");
                      }
                    } catch (err) {
                      setError(
                        `Supabase is saved, but the test did not pass: ${err instanceof Error ? err.message : "network error"}`,
                      );
                    } finally {
                      setSupaTesting(false);
                    }
                  }}
                  className="rounded-full bg-[var(--accent)] px-5 py-2.5 font-semibold text-white shadow-[var(--shadow-btn)] disabled:opacity-50"
                >
                  {supaTesting ? "Saving + testing…" : "Save & test Supabase"}
                </button>
                {(ownerSupabaseUrl || ownerSupabaseKey) && (
                  <button
                    type="button"
                    onClick={() => {
                      onSaveSupabase("", "");
                      setSupaUrlDraft("");
                      setSupaKeyDraft("");
                      setNotice("Supabase removed. History will keep saving in the studio.");
                    }}
                    className="rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(SUPABASE_SQL).catch(() => {});
                    setSqlCopied(true);
                    window.setTimeout(() => setSqlCopied(false), 1800);
                  }}
                  className="flex items-center gap-1.5 rounded-full border border-[var(--border)] px-5 py-2.5 font-semibold"
                >
                  {sqlCopied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                  {sqlCopied ? "SQL copied" : "Copy setup SQL"}
                </button>
              </div>
            </>
          )}
        </div>
        )}
      </div>

      {googleUser && (
        <div className="mt-10 border-t border-[var(--border)] pt-6">
          <button
            type="button"
            onClick={() => onGoogleUser(null)}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full border border-red-600/40 bg-red-500/10 px-6 py-3.5 font-bold text-red-700 dark:text-red-300 sm:w-auto sm:min-w-60"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" /> Sign out
          </button>
          <p className="mt-2.5 text-xs text-[var(--dim)]">Signed in as {googleUser.email}</p>
        </div>
      )}
    </section>
  );
}
