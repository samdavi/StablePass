/** Custom playful inline SVG cartoons, visual diagrams, BBC-style RockYou news card, and Anime.js parallax backdrop. */

import { useEffect, useRef, useState } from "react"
import { animate, createScope } from "animejs"
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  DatabaseIcon,
  ExternalLinkIcon,
  FingerprintIcon,
  KeyRoundIcon,
  MonitorIcon,
  NewspaperIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
} from "lucide-react"

import { morphTextToHash, shaHex } from "@/lib/game-data"

export type MascotMood = "happy" | "thinking" | "celebrating" | "alarmed"

/** Locky — friendly StablePass padlock mascot with expressive eyes. */
export function LockyMascot({
  mood = "happy",
  className = "size-20",
}: {
  mood?: MascotMood
  className?: string
}) {
  const rootRef = useRef<SVGSVGElement | null>(null)

  useEffect(() => {
    if (!rootRef.current) return
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    const scope = createScope({ root: rootRef }).add(() => {
      animate(".locky-body", {
        translateY: mood === "celebrating" ? [-4, 4] : [-2, 2],
        duration: mood === "celebrating" ? 550 : 1800,
        ease: "inOutSine",
        loop: true,
        alternate: true,
      })
      if (mood === "alarmed") {
        animate(".locky-shackle", {
          rotate: [-6, 6],
          duration: 300,
          ease: "inOutSine",
          loop: true,
          alternate: true,
        })
      }
    })
    return () => scope.revert()
  }, [mood])

  const bodyFill =
    mood === "alarmed"
      ? "#ef4444"
      : mood === "celebrating"
        ? "#10b981"
        : "var(--primary)"

  return (
    <svg ref={rootRef} viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
      <g className="locky-body">
        <path
          className="locky-shackle"
          style={{ transformOrigin: "60px 44px" }}
          d="M38 52 V36 C38 22 48 14 60 14 C72 14 82 22 82 36 V52"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
          opacity="0.75"
        />
        <rect x="24" y="48" width="72" height="58" rx="16" fill={bodyFill} />
        <rect x="31" y="55" width="12" height="40" rx="6" fill="white" opacity="0.16" />
        {mood === "celebrating" ? (
          <>
            <path d="M42 73 Q47 66 52 73" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M68 73 Q73 66 78 73" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
          </>
        ) : mood === "alarmed" ? (
          <>
            <circle cx="47" cy="72" r="6" fill="white" />
            <circle cx="73" cy="72" r="6" fill="white" />
            <circle cx="47" cy="72" r="2.5" fill="#1f2937" />
            <circle cx="73" cy="72" r="2.5" fill="#1f2937" />
          </>
        ) : (
          <>
            <circle cx="47" cy="72" r="5" fill="white" />
            <circle cx="73" cy="72" r="5" fill="white" />
            <circle cx={mood === "thinking" ? 49 : 48} cy={mood === "thinking" ? 70 : 72} r="2.2" fill="#0f172a" />
            <circle cx={mood === "thinking" ? 75 : 74} cy={mood === "thinking" ? 70 : 72} r="2.2" fill="#0f172a" />
          </>
        )}
        {mood === "celebrating" ? (
          <path d="M48 84 Q60 96 72 84" stroke="white" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        ) : mood === "alarmed" ? (
          <circle cx="60" cy="88" r="5" fill="white" />
        ) : mood === "thinking" ? (
          <path d="M52 87 Q60 84 68 87" stroke="white" strokeWidth="3" strokeLinecap="round" />
        ) : (
          <path d="M50 84 Q60 92 70 84" stroke="white" strokeWidth="3.2" strokeLinecap="round" />
        )}
        {mood === "celebrating" ? (
          <>
            <path d="M16 32 L19 25 L22 32 L29 35 L22 38 L19 45 L16 38 L9 35 Z" fill="#f59e0b" />
            <path d="M101 24 L103 19 L105 24 L110 26 L105 28 L103 33 L101 28 L96 26 Z" fill="#14b8a6" />
          </>
        ) : null}
      </g>
    </svg>
  )
}

export type HackerMood = "scheming" | "typing" | "defeated"

/** Hoodie — goofy cartoon hacker with laptop. */
export function HoodieHacker({
  mood = "scheming",
  className = "size-20",
}: {
  mood?: HackerMood
  className?: string
}) {
  const rootRef = useRef<SVGSVGElement | null>(null)

  useEffect(() => {
    if (!rootRef.current) return
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    const scope = createScope({ root: rootRef }).add(() => {
      animate(".hoodie-float", {
        translateY: mood === "typing" ? [-3, 1] : [-2, 2],
        duration: mood === "typing" ? 320 : 1600,
        ease: "inOutSine",
        loop: true,
        alternate: true,
      })
    })
    return () => scope.revert()
  }, [mood])

  return (
    <svg ref={rootRef} viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
      <g className="hoodie-float">
        <path
          d="M24 88 C24 48 36 22 60 22 C84 22 96 48 96 88 Z"
          fill={mood === "defeated" ? "#64748b" : "#1e293b"}
        />
        <ellipse cx="60" cy="56" rx="22" ry="20" fill="#0f172a" />
        {mood === "defeated" ? (
          <>
            <path d="M46 52 L54 60 M54 52 L46 60" stroke="#f87171" strokeWidth="3" strokeLinecap="round" />
            <path d="M66 52 L74 60 M74 52 L66 60" stroke="#f87171" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : (
          <>
            <rect x="45" y="52" width="10" height="5" rx="2.5" fill={mood === "typing" ? "#38bdf8" : "#f59e0b"} />
            <rect x="65" y="52" width="10" height="5" rx="2.5" fill={mood === "typing" ? "#38bdf8" : "#f59e0b"} />
          </>
        )}
        <rect x="26" y="76" width="68" height="30" rx="6" fill="#334155" stroke="#475569" strokeWidth="2" />
        <circle cx="60" cy="91" r="5" fill={mood === "defeated" ? "#94a3b8" : "#22c55e"} />
        {mood === "typing" ? (
          <>
            <circle cx="44" cy="91" r="2.2" fill="#38bdf8" />
            <circle cx="76" cy="91" r="2.2" fill="#38bdf8" />
          </>
        ) : null}
        {mood === "defeated" ? (
          <path d="M88 34 C88 34 94 42 94 46 A6 6 0 1 1 82 46 C82 42 88 34 88 34 Z" fill="#38bdf8" />
        ) : null}
      </g>
    </svg>
  )
}

/** Playful speech bubble paired with a cartoon mascot. */
export function MascotCallout({
  character = "locky",
  mood,
  speaker,
  children,
}: {
  character?: "locky" | "hoodie"
  mood?: MascotMood | HackerMood
  speaker: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border bg-muted/35 p-3.5 sm:items-center sm:gap-4 sm:p-4">
      <div className="shrink-0">
        {character === "locky" ? (
          <LockyMascot mood={(mood as MascotMood) || "happy"} className="size-14 sm:size-16" />
        ) : (
          <HoodieHacker mood={(mood as HackerMood) || "scheming"} className="size-14 sm:size-16" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wide text-primary uppercase">{speaker}</p>
        <div className="mt-0.5 text-sm leading-relaxed text-foreground">{children}</div>
      </div>
    </div>
  )
}

/** Visual 3-icon strip showing Website Login -> Hash -> Database for beginners (Level 1). */
export function VisualPipelineDiagram() {
  const items = [
    { icon: MonitorIcon, label: "You Log In to a Website", color: "text-sky-600 bg-sky-500/15 dark:text-sky-400" },
    { icon: FingerprintIcon, label: "One-Way Hash", color: "text-primary bg-primary/15" },
    { icon: DatabaseIcon, label: "Database", color: "text-emerald-600 bg-emerald-500/15 dark:text-emerald-400" },
  ]
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border bg-background/70 p-2.5 sm:gap-3">
      {items.map((item, idx) => (
        <div key={item.label} className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2 rounded-xl border bg-card px-2.5 py-1.5">
            <span className={`flex size-6 items-center justify-center rounded-lg ${item.color}`}>
              <item.icon className="size-3.5" />
            </span>
            <span className="text-xs font-semibold">{item.label}</span>
          </div>
          {idx < items.length - 1 ? <ArrowRightIcon className="size-3.5 text-muted-foreground" /> : null}
        </div>
      ))}
    </div>
  )
}

/** Visual BBC/Tech-News style breaking-news card introducing the 2012 LinkedIn unsalted SHA-1 hash breach. */
export function LinkedInHashLeakCard() {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-red-700 px-4 py-2 text-white">
        <div className="flex items-center gap-2">
          <NewspaperIcon className="size-4" />
          <span className="text-xs font-extrabold tracking-widest uppercase">CYBER ARCHIVE · REAL HASH BREACH</span>
        </div>
        <span className="text-[11px] font-medium opacity-90">June 2012 · LinkedIn Leak</span>
      </div>
      <div className="grid min-w-0 grid-cols-1 gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <h3 className="text-base font-bold leading-snug sm:text-lg">
            “117 Million Unsalted SHA-1 Password Hashes Leaked &amp; Cracked”
          </h3>
          <p className="text-xs text-muted-foreground">
            LinkedIn <em>did</em> hash passwords — but used fast{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono">SHA-1</code> hashes that were easily looked up.
            Within hours, attackers ran rainbow tables &amp; cracking lists and reversed over <strong>90%</strong> of
            the stolen hashes back into real passwords.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href="https://en.wikipedia.org/wiki/2012_LinkedIn_hack"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
            >
              Read the real 2012 LinkedIn hash breach story
              <ExternalLinkIcon className="size-3" />
            </a>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-1">
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-center">
            <p className="text-sm font-extrabold text-red-700 tabular-nums dark:text-red-300">117M</p>
            <p className="text-[10px] text-muted-foreground">Hashes Stolen</p>
          </div>
          <div className="rounded-xl border bg-muted/40 px-3 py-2 text-center">
            <p className="font-mono text-xs font-extrabold text-foreground">SHA-1</p>
            <p className="text-[10px] text-muted-foreground">Fast Hash</p>
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-center">
            <p className="text-sm font-extrabold text-amber-700 tabular-nums dark:text-amber-300">90%+</p>
            <p className="text-[10px] text-muted-foreground">Reversed</p>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Visual 3-step hash -> rainbow table diagram (Levels 3 & 4). */
export function VisualHashFlowDiagram({ mode }: { mode: "hash" | "reverse" }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 rounded-2xl border bg-background/70 p-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
      <div className="flex items-center gap-2 rounded-xl border bg-card p-2.5">
        <KeyRoundIcon className="size-5 shrink-0 text-sky-500" />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            {mode === "hash" ? "1. Plain Word" : "1. Stolen Hash"}
          </p>
          <p className="truncate font-mono text-xs font-bold">
            {mode === "hash" ? "password" : "5f4dcc3b…"}
          </p>
        </div>
      </div>
      <ArrowRightIcon className="mx-auto hidden size-4 text-muted-foreground sm:block" />
      <div className="flex items-center gap-2 rounded-xl border bg-card p-2.5">
        <FingerprintIcon className="size-5 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            {mode === "hash" ? "2. MD5 / SHA-1" : "2. Rainbow Table"}
          </p>
          <p className="truncate text-xs font-medium">
            {mode === "hash" ? "One-way scramble" : "Instant lookup"}
          </p>
        </div>
      </div>
      <ArrowRightIcon className="mx-auto hidden size-4 text-muted-foreground sm:block" />
      <div className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5">
        {mode === "hash" ? (
          <AlertTriangleIcon className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />
        ) : (
          <ShieldCheckIcon className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        )}
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            {mode === "hash" ? "3. Still Sensitive!" : "3. Cracked!"}
          </p>
          <p className="truncate font-mono text-xs font-bold">
            {mode === "hash" ? "5f4dcc3b…" : "“password”"}
          </p>
        </div>
      </div>
    </div>
  )
}

const PREVIEW_PLAIN = "sunshine"
const FALLBACK_SHA256 = "611b5a044a75e5f46a7d39b9a9c28a56"

/**
 * Interactive Play & Scrub Basic Overview stage (no wheel hijacking).
 * Click Play (or drag the slider) to watch "sunshine" morph character-by-character into its real SHA-256 hash
 * and land inside a mini 2x2 Excel-style database table.
 */
export function ScrollytellingIntroStage({ onContinue }: { onContinue?: () => void }) {
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [realSha256, setRealSha256] = useState(FALLBACK_SHA256)
  const progressRef = useRef(0)

  useEffect(() => {
    void shaHex("SHA-256", PREVIEW_PLAIN).then(setRealSha256)
  }, [])

  useEffect(() => {
    progressRef.current = progress
  }, [progress])

  // Smooth Play / Replay animation
  useEffect(() => {
    if (!playing) return
    let rafId = 0
    const startVal = progressRef.current >= 0.99 ? 0 : progressRef.current
    const startTime = performance.now()
    const duration = Math.max(450, (1 - startVal) * 2600)

    const tick = (now: number) => {
      const p = Math.min(1, startVal + ((now - startTime) / duration) * (1 - startVal))
      progressRef.current = p
      setProgress(p)
      if (p < 1) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        setPlaying(false)
      }
    }
    rafId = window.requestAnimationFrame(tick)
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [playing])

  const morphT = Math.max(0, Math.min(1, (progress - 0.22) / 0.52))
  const morphedLabel = morphTextToHash(PREVIEW_PLAIN, realSha256, morphT)
  const pillLeftPct = 16.6 + progress * 66.8
  const pillOpacity = progress > 0.9 ? Math.max(0, 1 - (progress - 0.9) * 10) : 1
  const pillScale = progress > 0.85 ? 1 - (progress - 0.85) * 2.5 : 1
  const hashRotation = Math.round(morphT * 360)
  const hashActive = progress >= 0.35
  const dbActive = progress >= 0.82
  const phaseLabel =
    progress < 0.22
      ? "Plaintext Password"
      : progress < 0.76
        ? "Morphing into SHA-256…"
        : "Saved in Database!"

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5 overflow-hidden rounded-2xl border-2 border-primary/25 bg-muted/20 p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-bold tracking-wider text-primary uppercase">Basic Overview</p>
          <h3 className="text-sm font-bold tracking-tight sm:text-base">
            Click Play (or drag the slider) to watch plaintext morph into a SHA-256 hash
          </h3>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-full border bg-background px-2.5 py-1 font-mono text-xs font-semibold text-primary tabular-nums">
          {Math.round(progress * 100)}%
        </span>
      </div>

      {/* Aligned 3-node stage with bubbles under every stage + mini 2x2 Excel table under Stage 3 */}
      <div className="relative pt-2 pb-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[32px] right-[16.6%] left-[16.6%] h-1 -translate-y-1/2 rounded-full border-t-2 border-dashed border-border sm:top-[40px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[32px] left-[16.6%] h-1 -translate-y-1/2 origin-left rounded-full bg-gradient-to-r from-sky-500 via-primary to-emerald-500 sm:top-[40px]"
          style={{ width: `${66.8 * progress}%` }}
        />

        <div className="relative z-10 grid grid-cols-3 items-start gap-1.5 sm:gap-4">
          {/* Stage 1 + Plaintext Bubble */}
          <div className="flex min-w-0 flex-col items-center gap-2 text-center">
            <div className="flex size-12 items-center justify-center rounded-2xl border-2 border-sky-500/50 bg-background text-sky-600 shadow-sm sm:size-16 dark:text-sky-400">
              <MonitorIcon className="size-6 sm:size-8" />
            </div>
            <p className="text-[10px] leading-tight font-bold sm:text-xs">1. You log in to a website</p>
            <div className="max-w-full rounded-xl border border-sky-500/40 bg-sky-500/10 px-2 py-1 text-center shadow-xs sm:px-2.5 sm:py-1.5">
              <p className="text-[9px] font-bold tracking-wide text-sky-700 uppercase dark:text-sky-300">Plaintext</p>
              <code className="block truncate font-mono text-[10px] font-bold text-foreground sm:text-xs">
                "{PREVIEW_PLAIN}"
              </code>
            </div>
          </div>

          {/* Stage 2 + SHA-256 Hash Bubble */}
          <div className="flex min-w-0 flex-col items-center gap-2 text-center">
            <div
              className="flex size-12 items-center justify-center rounded-2xl border-2 border-primary/60 bg-background text-primary shadow-sm sm:size-16"
              style={{
                transform: `rotate(${hashRotation}deg) scale(${morphT > 0 && morphT < 1 ? 1.12 : 1})`,
              }}
            >
              <FingerprintIcon className="size-6 sm:size-8" />
            </div>
            <p className="text-[10px] leading-tight font-bold sm:text-xs">2. One-Way Hash (SHA-256)</p>
            <div
              className={`max-w-full rounded-xl border px-2 py-1 text-center shadow-xs transition-all sm:px-2.5 sm:py-1.5 ${
                hashActive
                  ? "border-primary/50 bg-primary/10 opacity-100"
                  : "border-border bg-background/70 opacity-60"
              }`}
            >
              <p className="text-[9px] font-bold tracking-wide text-primary uppercase">SHA-256</p>
              <code className="block max-w-full truncate font-mono text-[10px] font-bold text-foreground sm:max-w-[160px] sm:text-[11px]">
                {hashActive ? `${realSha256.slice(0, 10)}…` : "Waiting…"}
              </code>
            </div>
          </div>

          {/* Stage 3 + Mini 2-column x 2-row Excel Database Table */}
          <div className="flex min-w-0 flex-col items-center gap-2 text-center">
            <div
              className={`flex size-12 items-center justify-center rounded-2xl border-2 shadow-sm transition-all sm:size-16 ${
                dbActive
                  ? "scale-110 border-emerald-500 bg-emerald-50 text-emerald-600 ring-4 ring-emerald-500/20 dark:bg-emerald-950 dark:text-emerald-400"
                  : "border-emerald-500/40 bg-background text-emerald-600/80 dark:text-emerald-400/80"
              }`}
            >
              <DatabaseIcon className="size-6 sm:size-8" />
            </div>
            <p className="text-[10px] leading-tight font-bold sm:text-xs">3. Website Database</p>

            {/* Compact mobile bubble (full 2x2 Excel table renders cleanly right below on phones) */}
            <div
              className={`max-w-full rounded-xl border px-2 py-1 text-center shadow-xs transition-all sm:hidden ${
                dbActive
                  ? "border-emerald-500/60 bg-emerald-500/10 opacity-100"
                  : "border-border bg-background/70 opacity-60"
              }`}
            >
              <p className="text-[9px] font-bold tracking-wide text-emerald-700 uppercase dark:text-emerald-300">
                Excel DB
              </p>
              <code className="block max-w-full truncate font-mono text-[10px] font-bold text-foreground">
                {dbActive ? "Saved ✓" : "Waiting…"}
              </code>
            </div>

            {/* Mini 2x2 Excel spreadsheet preview on tablet/desktop */}
            <div
              className={`hidden w-full max-w-[230px] overflow-hidden rounded-lg border text-left transition-all sm:block ${
                dbActive
                  ? "border-emerald-600/60 bg-background opacity-100 shadow-sm"
                  : "border-border bg-background/70 opacity-65"
              }`}
            >
              <div className="bg-emerald-700 px-2 py-0.5 font-mono text-[9px] font-bold text-white dark:bg-emerald-800">
                users (Excel view)
              </div>
              <table className="w-full table-fixed border-collapse font-mono text-[9px] sm:text-[10px]">
                <thead>
                  <tr className="bg-muted/70 text-muted-foreground">
                    <th className="w-[46%] border border-border px-1.5 py-0.5 font-bold">username</th>
                    <th className="w-[54%] border border-border px-1.5 py-0.5 font-bold">sha256</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className={dbActive ? "bg-emerald-500/12" : ""}>
                    <td className="truncate border border-border px-1.5 py-1 font-semibold text-foreground">
                      Sam Davies
                    </td>
                    <td className="truncate border border-border px-1.5 py-1 font-semibold text-emerald-700 dark:text-emerald-300">
                      {dbActive ? `${realSha256.slice(0, 10)}…` : "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Live Moving & Character-Morphing Pill */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 z-20"
          style={{
            left: `${pillLeftPct}%`,
            opacity: pillOpacity,
            transform: `translateX(-50%) scale(${pillScale})`,
          }}
        >
          <div className="flex flex-col items-center gap-1">
            <span className="whitespace-nowrap text-[10px] font-semibold tracking-wide text-primary uppercase">
              {phaseLabel}
            </span>
            <span
              className={`inline-block max-w-[200px] truncate rounded-xl border-2 px-3 py-1 font-mono text-xs font-bold shadow-md transition-colors ${
                morphT < 0.2
                  ? "border-sky-500/60 bg-sky-500/10 text-sky-900 dark:text-sky-200"
                  : morphT < 0.85
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {morphT < 0.05 ? `"${morphedLabel}"` : morphedLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Full-width readable 2x2 Excel spreadsheet preview on phones (< sm) */}
      <div
        className={`overflow-hidden rounded-lg border text-left transition-all sm:hidden ${
          dbActive
            ? "border-emerald-600/60 bg-background opacity-100 shadow-sm"
            : "border-border bg-background/70 opacity-75"
        }`}
      >
        <div className="bg-emerald-700 px-2.5 py-1 font-mono text-[10px] font-bold text-white dark:bg-emerald-800">
          users (Excel view · 3. Website Database)
        </div>
        <table className="w-full table-fixed border-collapse font-mono text-[11px]">
          <thead>
            <tr className="bg-muted/70 text-muted-foreground">
              <th className="w-[42%] border border-border px-2 py-1 text-left font-bold">username</th>
              <th className="w-[58%] border border-border px-2 py-1 text-left font-bold">sha256</th>
            </tr>
          </thead>
          <tbody>
            <tr className={dbActive ? "bg-emerald-500/12" : ""}>
              <td className="truncate border border-border px-2 py-1.5 font-semibold text-foreground">Sam Davies</td>
              <td className="truncate border border-border px-2 py-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                {dbActive ? `${realSha256.slice(0, 14)}…` : "—"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Interactive Play Button + Scrubber Slider + Continue */}
      <div className="grid gap-3 border-t pt-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-guide-target={progress < 0.82 ? "stage-0" : undefined}
            data-guide-title="Basic Overview"
            data-guide-tip="Click Play (or drag the slider) to watch 'sunshine' morph into a SHA-256 hash and save into the Excel database!"
            data-guide-action="Show me"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border-2 border-primary/50 bg-primary/10 px-3.5 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            {playing ? (
              <>
                <PauseIcon className="size-3.5" />
                Pause
              </>
            ) : progress >= 0.99 ? (
              <>
                <RotateCcwIcon className="size-3.5" />
                Replay
              </>
            ) : (
              <>
                <PlayIcon className="size-3.5" />
                Play
              </>
            )}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(progress * 100)}
            onChange={(e) => {
              setPlaying(false)
              const next = Number(e.target.value) / 100
              progressRef.current = next
              setProgress(next)
            }}
            aria-label="Scrub password to SHA-256 hash animation"
            className="h-2 min-w-36 flex-1 cursor-pointer accent-teal-700"
          />
        </div>

        {onContinue ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {dbActive
                ? "Got it! Ready to try signing up yourself?"
                : "Click Play or drag the slider to explore, then continue to Sign Up."}
            </span>
            <button
              type="button"
              data-guide-target={progress >= 0.82 ? "stage-0" : undefined}
              data-guide-title="Ready to Try!"
              data-guide-tip="Click Next: Try Signing Up to enter your own pretend password and watch it warp into the database!"
              data-guide-action="Show me"
              onClick={onContinue}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
            >
              Next: Try Signing Up
              <ArrowRightIcon className="size-4" />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  )
}

/**
 * Anime.js-inspired continuous parallax universe backdrop.
 * Moves smoothly across 3 depth layers in response to scroll, pointer movement, and level transitions.
 */
export function ParallaxUniverseBackdrop({ levelIndex }: { levelIndex: number }) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const farRef = useRef<HTMLDivElement | null>(null)
  const midRef = useRef<HTMLDivElement | null>(null)
  const nearRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!rootRef.current) return
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return

    const scope = createScope({ root: rootRef }).add(() => {
      // Gentle ambient float on geometric shapes
      animate(".parallax-orb", {
        translateY: [{ to: -16, duration: 2800 }, { to: 14, duration: 3000 }],
        rotate: [{ to: 16, duration: 3600 }],
        ease: "inOutSine",
        loop: true,
        alternate: true,
        delay: (_, i) => (i ?? 0) * 350,
      })
      // Flowing dashed circuit spine (animejs.com style continuous line)
      animate(".parallax-circuit-line", {
        strokeDashoffset: [0, -160],
        duration: 4500,
        ease: "linear",
        loop: true,
      })
    })

    const onScroll = () => {
      const y = window.scrollY
      if (farRef.current) farRef.current.style.transform = `translate3d(0, ${y * 0.08}px, 0)`
      if (midRef.current) midRef.current.style.transform = `translate3d(0, ${y * 0.16}px, 0)`
      if (nearRef.current) nearRef.current.style.transform = `translate3d(0, ${y * 0.24}px, 0)`
    }

    const onPointerMove = (e: PointerEvent) => {
      if (window.innerWidth < 768) return
      const nx = e.clientX / window.innerWidth - 0.5
      const ny = e.clientY / window.innerHeight - 0.5
      if (midRef.current) {
        animate(midRef.current, {
          translateX: nx * -22,
          translateY: window.scrollY * 0.16 + ny * -14,
          duration: 600,
          ease: "outQuad",
        })
      }
      if (nearRef.current) {
        animate(nearRef.current, {
          translateX: nx * 30,
          translateY: window.scrollY * 0.24 + ny * 18,
          duration: 500,
          ease: "outQuad",
        })
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("pointermove", onPointerMove, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("pointermove", onPointerMove)
      scope.revert()
    }
  }, [])

  // Smooth horizontal world shift as the player advances through levels
  useEffect(() => {
    if (!farRef.current) return
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return
    animate(farRef.current, {
      translateX: levelIndex * -18,
      duration: 750,
      ease: "outCubic",
    })
  }, [levelIndex])

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
    >
      {/* Far layer: subtle radial glows & dot grid */}
      <div ref={farRef} className="absolute inset-0 opacity-60 dark:opacity-45">
        <div className="absolute -top-20 left-1/4 size-72 rounded-full bg-primary/15 blur-3xl" />
        <div className="absolute right-1/5 -bottom-24 size-80 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="absolute top-1/2 -left-16 size-64 rounded-full bg-amber-500/10 blur-3xl" />
      </div>

      {/* Mid layer: floating Anime.js-style geometric vectors */}
      <div ref={midRef} className="absolute inset-0 opacity-45 dark:opacity-30">
        <svg className="parallax-orb absolute top-8 left-6 size-12 text-primary/50" viewBox="0 0 48 48" fill="none">
          <rect x="6" y="6" width="36" height="36" rx="10" stroke="currentColor" strokeWidth="2.2" strokeDasharray="6 4" />
          <circle cx="24" cy="24" r="6" fill="currentColor" opacity="0.5" />
        </svg>
        <svg className="parallax-orb absolute top-16 right-10 size-11 text-amber-500/60" viewBox="0 0 48 48" fill="none">
          <polygon points="24,4 44,38 4,38" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
        <svg className="parallax-orb absolute bottom-20 left-10 size-12 text-emerald-500/50" viewBox="0 0 48 48" fill="none">
          <path d="M24 4 L42 14 V34 L24 44 L6 34 V14 Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
        <svg className="parallax-orb absolute right-14 bottom-12 size-10 text-sky-500/55" viewBox="0 0 44 44" fill="none">
          <circle cx="22" cy="22" r="16" stroke="currentColor" strokeWidth="2.2" />
          <path d="M22 12 V32 M12 22 H32" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>

      {/* Near layer: continuous flowing SVG circuit spine */}
      <div ref={nearRef} className="absolute inset-0 opacity-25 dark:opacity-20">
        <svg className="h-full w-full" preserveAspectRatio="none" viewBox="0 0 1200 600" fill="none">
          <path
            className="parallax-circuit-line"
            d="M-20 90 C 240 40, 380 180, 620 120 C 860 60, 980 210, 1220 140"
            stroke="var(--primary)"
            strokeWidth="2.5"
            strokeDasharray="12 10"
          />
          <path
            className="parallax-circuit-line"
            d="M-20 490 C 260 420, 440 560, 700 470 C 920 390, 1040 510, 1220 460"
            stroke="#10b981"
            strokeWidth="2"
            strokeDasharray="8 12"
          />
        </svg>
      </div>
    </div>
  )
}
