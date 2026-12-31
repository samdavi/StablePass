/** The 7 connected interactive stages of "Crack the Vault" — beginner-friendly password security quiz. */

import { useEffect, useRef, useState } from "react"
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { animate } from "animejs"
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  BotIcon,
  CheckCircle2Icon,
  CopyIcon,
  CreditCardIcon,
  DatabaseIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  FingerprintIcon,
  FlameIcon,
  GlobeIcon,
  GripVerticalIcon,
  KeyRoundIcon,
  Loader2Icon,
  LockIcon,
  LogInIcon,
  MailIcon,
  MonitorIcon,
  RotateCcwIcon,
  Share2Icon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  TerminalIcon,
  UnlockIcon,
  UserIcon,
  XCircleIcon,
} from "lucide-react"
import { toast } from "sonner"

import {
  HoodieHacker,
  LinkedInHashLeakCard,
  LockyMascot,
  MascotCallout,
  ScrollytellingIntroStage,
  VisualHashFlowDiagram,
  VisualPipelineDiagram,
} from "@/components/game/game-illustrations"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { errorMessage, postAnalyze, postReverseHash, type AnalyzeResult } from "@/lib/api"
import { launchConfettiFromElement } from "@/lib/confetti"
import {
  HACKER_BAIT_CARDS,
  INITIAL_SCRAMBLED_PIPELINE,
  STORAGE_PIPELINE_STEPS,
  morphTextToHash,
  shaHex,
  type HackerBaitCard,
  type PipelineStepItem,
} from "@/lib/game-data"

const QUIZ_USERNAME = "Sam Davies"

// ---------------------------------------------------------------------------
// SHARED: Excel-Style Spreadsheet View for Every Database Table in the Quiz
// ---------------------------------------------------------------------------

type DbRow = {
  username: string
  hash: string
  highlight?: "teal" | "emerald" | "red"
  muted?: boolean
}

function DatabaseSpreadsheet({
  title,
  hashColumnLabel = "password_hash",
  badge,
  tone = "default",
  rows,
}: {
  title: string
  hashColumnLabel?: string
  badge?: React.ReactNode
  tone?: "default" | "breached"
  rows: DbRow[]
}) {
  const isBreached = tone === "breached"
  return (
    <div
      className={`w-full min-w-0 overflow-hidden rounded-xl border-2 bg-card shadow-xs ${
        isBreached ? "border-destructive/60" : "border-emerald-700/35 dark:border-emerald-500/40"
      }`}
    >
      {/* Excel-style top bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 text-xs font-semibold text-white ${
          isBreached ? "bg-red-700" : "bg-emerald-700 dark:bg-emerald-800"
        }`}
      >
        <span className="flex items-center gap-1.5 font-mono">
          <DatabaseIcon className="size-3.5 shrink-0" />
          {title}
        </span>
        {badge ? <div>{badge}</div> : null}
      </div>

      {/* Spreadsheet Grid with A/B headers & 1/2/3 row numbers */}
      <div className="overflow-x-auto bg-background">
        <table className="w-full border-collapse text-left font-mono text-[11px] sm:text-xs">
          <thead>
            {/* Excel column letter bar */}
            <tr className="bg-muted/80 text-center text-[10px] font-bold text-muted-foreground">
              <th className="w-8 border border-border px-1.5 py-0.5"></th>
              <th className="border border-border px-2.5 py-0.5">A</th>
              <th className="border border-border px-2.5 py-0.5">B</th>
            </tr>
            {/* Row 1: Column names */}
            <tr className="bg-muted/45 font-bold text-foreground">
              <td className="border border-border bg-muted/80 px-1.5 py-1 text-center text-[10px] text-muted-foreground">
                1
              </td>
              <td className="border border-border px-2.5 py-1 whitespace-nowrap">username</td>
              <td className="border border-border px-2.5 py-1">{hashColumnLabel}</td>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => {
              const rowBg =
                row.highlight === "red"
                  ? "bg-destructive/10"
                  : row.highlight === "emerald"
                    ? "bg-emerald-500/12"
                    : row.highlight === "teal"
                      ? "bg-primary/10"
                      : ""
              return (
                <tr key={`${row.username}-${idx}`} className={`${rowBg} ${row.muted ? "opacity-60" : ""}`}>
                  <td className="border border-border bg-muted/80 px-1.5 py-1.5 text-center text-[10px] font-bold text-muted-foreground">
                    {idx + 2}
                  </td>
                  <td className="border border-border px-2.5 py-1.5 font-semibold whitespace-nowrap text-foreground">
                    {row.username}
                  </td>
                  <td
                    className={`border border-border px-2.5 py-1.5 break-all ${
                      row.highlight === "red"
                        ? "font-semibold text-destructive"
                        : row.highlight === "emerald"
                          ? "font-semibold text-emerald-700 dark:text-emerald-300"
                          : row.highlight === "teal"
                            ? "font-semibold text-primary"
                            : "text-muted-foreground"
                    }`}
                  >
                    {row.hash}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// SHARED: Realistic Website Browser Frame for Authentic Login Forms
// ---------------------------------------------------------------------------

function MockBrowserWindow({
  url,
  badge,
  badgeVariant = "secondary",
  children,
}: {
  url: string
  badge?: string
  badgeVariant?: "default" | "secondary" | "destructive" | "outline"
  children: React.ReactNode
}) {
  return (
    <div className="w-full min-w-0 overflow-hidden rounded-2xl border-2 border-border bg-card shadow-md">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/60 px-3 py-2 sm:px-3.5">
        <div className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-red-400/90" />
          <span className="size-2.5 rounded-full bg-amber-400/90" />
          <span className="size-2.5 rounded-full bg-emerald-400/90" />
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-center">
          <div className="flex max-w-full items-center gap-1.5 truncate rounded-full border bg-background/90 px-2.5 py-0.5 text-[11px] text-muted-foreground sm:max-w-sm sm:px-3">
            <LockIcon className="size-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="truncate font-mono">{url}</span>
          </div>
        </div>
        {badge ? (
          <Badge variant={badgeVariant} className="text-[10px]">
            {badge}
          </Badge>
        ) : (
          <div className="hidden w-10 sm:block" />
        )}
      </div>
      <div className="p-4 sm:p-6">{children}</div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// STAGE 0 (INTRO): Real Login Form + Animated Password Warp into Database!
// ---------------------------------------------------------------------------

export function LevelIntroDemo({
  completed,
  onComplete,
}: {
  completed?: boolean
  onComplete: () => void
}) {
  // Vertical continuous journey inside Intro: 0 (Basic overview) -> 1 (Sign up) -> 2 (Warp & DB) -> 3 (Log in) -> 4 (Matched!)
  const [unlockedStep, setUnlockedStep] = useState(0)
  const [warping, setWarping] = useState(false)
  const [chosenPassword, setChosenPassword] = useState("")
  const [storedHash, setStoredHash] = useState("")
  const [warpProgress, setWarpProgress] = useState(0)
  const [loginAttempt, setLoginAttempt] = useState("")
  const [attemptHash, setAttemptHash] = useState("")
  const [mismatch, setMismatch] = useState(false)
  const cardRef = useRef<HTMLDivElement | null>(null)

  function scrollToIntroStep(stepId: string) {
    window.setTimeout(() => {
      const el = document.getElementById(stepId)
      if (!el) return
      const headerHeight = document.querySelector("header")?.getBoundingClientRect().height ?? 175
      const y = el.getBoundingClientRect().top + window.scrollY - (headerHeight + 16)
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" })
    }, 60)
  }

  async function handleSignup(e?: React.FormEvent, presetPassword?: string) {
    e?.preventDefault()
    const pw = (presetPassword ?? chosenPassword).trim()
    if (!pw || unlockedStep >= 2) return
    setChosenPassword(pw)
    const digest = await shaHex("SHA-256", pw)
    setStoredHash(digest)
    setWarpProgress(0)
    setUnlockedStep(2)
    scrollToIntroStep("intro-step-2")

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setWarpProgress(1)
      setWarping(false)
      return
    }
    setWarping(true)
  }

  // Smooth 2.3s character-by-character plaintext -> SHA-256 morph & warp into the Database
  useEffect(() => {
    if (!warping) return
    let rafId = 0
    const duration = 2300
    const start = performance.now()

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      setWarpProgress(p)
      if (p < 1) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        window.setTimeout(() => setWarping(false), 240)
      }
    }
    rafId = window.requestAnimationFrame(tick)
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [warping])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    if (!loginAttempt) return
    const digest = await shaHex("SHA-256", loginAttempt)
    setAttemptHash(digest)
    if (digest === storedHash) {
      setMismatch(false)
      setUnlockedStep(4)
      launchConfettiFromElement(cardRef.current)
      toast.success("Hashes match 100% — Logged in!", {
        description: "The website never needed to store your actual password.",
      })
    } else {
      setMismatch(true)
    }
  }

  const hashesMatch = Boolean(attemptHash && storedHash && attemptHash === storedHash)
  const matched = unlockedStep >= 4

  return (
    <div ref={cardRef} className="grid min-w-0 grid-cols-1 gap-5">
      <MascotCallout
        character="locky"
        mood={matched ? "celebrating" : mismatch ? "thinking" : "happy"}
        speaker="Locky the Padlock"
      >
        {unlockedStep === 0 ? (
          <>
            Welcome! Start with the <strong>Basic Overview</strong> below — click <strong>Play</strong> (or drag the
            slider) to watch <code className="rounded bg-muted px-1 font-mono">"sunshine"</code> morph into a{" "}
            <strong>SHA-256</strong> hash, then scroll down through your entire Password Journey!
          </>
        ) : unlockedStep === 1 ? (
          <>
            Now try it yourself on a real sign-up form for <strong>{QUIZ_USERNAME}</strong>! Enter any pretend password
            below (never use a real one!) and click <strong>Create Account</strong>.
          </>
        ) : warping ? (
          <>
            <strong>Watch closely!</strong> Your password is morphing character-by-character into a one-way{" "}
            <strong>SHA-256</strong> hash and warping straight into the database…
          </>
        ) : unlockedStep === 2 ? (
          <>
            <strong>Look inside the Excel database!</strong> Only <strong>{QUIZ_USERNAME}</strong> and the{" "}
            <strong>SHA-256 hash</strong> were saved. Click <strong>Now Try Logging In</strong> to continue downward!
          </>
        ) : !matched ? (
          <>
            Now log back in below! Type{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono font-semibold">{chosenPassword}</code> (or try a
            typo first!) and watch the database compare both hashes side by side.
          </>
        ) : (
          <>
            <strong>100% Identical Hashes — Access Granted!</strong> Every step of your sign-up &amp; login journey is
            right here on the canvas. Unlock Level 1 below!
          </>
        )}
      </MascotCallout>

      {/* STEP 0: Basic Overview (stays visible on canvas!) */}
      <div id="intro-step-0" className="grid gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-primary">
          <Badge variant={unlockedStep === 0 ? "default" : "secondary"} className="gap-1">
            <FingerprintIcon className="size-3" />
            {unlockedStep > 0 ? "✓ " : ""}0. Basic overview
          </Badge>
        </div>
        <ScrollytellingIntroStage
          onContinue={
            unlockedStep === 0
              ? () => {
                  setUnlockedStep(1)
                  scrollToIntroStep("intro-step-1")
                }
              : undefined
          }
        />
      </div>

      {/* STEP 1: Realistic Website Sign-Up Form (unfolds vertically below Step 0!) */}
      {unlockedStep >= 1 ? (
        <>
          <div className="flex justify-center text-primary/60" aria-hidden="true">
            <ArrowDownIcon className="size-5" />
          </div>
          <div id="intro-step-1" className="grid gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-primary">
              <Badge variant={unlockedStep === 1 ? "default" : "secondary"} className="gap-1">
                <MonitorIcon className="size-3" />
                {unlockedStep > 1 ? "✓ " : ""}1. Sign up
              </Badge>
            </div>
            <MockBrowserWindow
              url="https://myaccount.example/signup"
              badge={unlockedStep > 1 ? "Account Created ✓" : "Sign Up Demo"}
              badgeVariant={unlockedStep > 1 ? "default" : "secondary"}
            >
              <div className="mx-auto grid max-w-sm gap-4">
                <div className="grid place-items-center gap-1 text-center">
                  <div className="flex size-11 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                    <MonitorIcon className="size-5" />
                  </div>
                  <h3 className="text-lg font-bold">Create your account</h3>
                  <p className="text-xs text-muted-foreground">Try signing up with any pretend password</p>
                </div>
                <form onSubmit={(e) => void handleSignup(e)} className="grid gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="intro-user" className="text-xs">
                      Username
                    </Label>
                    <div className="relative">
                      <UserIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="intro-user"
                        value={QUIZ_USERNAME}
                        readOnly
                        className="h-10 cursor-not-allowed bg-muted/40 pl-9 text-sm font-medium"
                      />
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="intro-pass" className="text-xs">
                      Password
                    </Label>
                    <div className="relative">
                      <KeyRoundIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        id="intro-pass"
                        data-guide-target={unlockedStep === 1 && !chosenPassword.trim() ? "stage-0" : undefined}
                        data-guide-title="Step 1 · Type a Password"
                        data-guide-tip="Type any pretend password here (or tap 'cat123' below), then click Create Account!"
                        data-guide-action="Show me"
                        value={chosenPassword}
                        disabled={unlockedStep >= 2}
                        onChange={(e) => setChosenPassword(e.target.value)}
                        placeholder="Type a pretend password (e.g. cat123)"
                        autoComplete="off"
                        className="h-10 pl-9 font-mono text-sm placeholder:font-sans placeholder:text-xs"
                      />
                    </div>
                  </div>
                  {unlockedStep === 1 ? (
                    <Button
                      type="submit"
                      size="lg"
                      data-guide-target={chosenPassword.trim() ? "stage-0" : undefined}
                      data-guide-title="Step 1 · Create Account"
                      data-guide-tip="Now click Create Account to watch your password morph into a SHA-256 hash!"
                      data-guide-action="Show me"
                      className="mt-1 h-10 w-full"
                      disabled={!chosenPassword.trim()}
                    >
                      Create Account
                      <ArrowDownIcon />
                    </Button>
                  ) : (
                    <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-center text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      ✓ Sent “{chosenPassword}” to the server for hashing
                    </div>
                  )}
                </form>
                {unlockedStep === 1 ? (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-muted-foreground">
                    <span>Quick test:</span>
                    {["cat123", "sunshine", "pizza99"].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => void handleSignup(undefined, sample)}
                        className="rounded-md border bg-muted/40 px-2 py-0.5 font-mono text-xs text-foreground hover:border-primary hover:bg-primary/5"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </MockBrowserWindow>
          </div>
        </>
      ) : null}

      {/* STEP 2: Live Morph Warp + Saved Excel Database Table (unfolds vertically below Step 1!) */}
      {unlockedStep >= 2 ? (
        <>
          <div className="flex justify-center text-primary/60" aria-hidden="true">
            <ArrowDownIcon className="size-5" />
          </div>
          <div id="intro-step-2" className="grid min-w-0 grid-cols-1 gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-primary">
              <Badge variant={unlockedStep === 2 ? "default" : "secondary"} className="gap-1">
                <DatabaseIcon className="size-3" />
                {unlockedStep > 2 ? "✓ " : ""}2. Warp into database
              </Badge>
            </div>

            {warping ? (() => {
              const morphT = Math.max(0, Math.min(1, (warpProgress - 0.18) / 0.56))
              const morphed = morphTextToHash(chosenPassword, storedHash, morphT)
              const leftPct = 16.6 + warpProgress * 66.8
              const opacity = warpProgress > 0.9 ? Math.max(0, 1 - (warpProgress - 0.9) * 10) : 1
              const scale = warpProgress > 0.85 ? 1 - (warpProgress - 0.85) * 2.5 : 1
              const dbPulse = warpProgress >= 0.84
              const phase =
                warpProgress < 0.18
                  ? "1. Logging in to the website…"
                  : warpProgress < 0.76
                    ? "2. Morphing plaintext into SHA-256 hash…"
                    : "3. Warping hash into database vault!"

              return (
                <div className="relative overflow-hidden rounded-2xl border-2 border-primary/40 bg-slate-950 px-4 py-8 text-white shadow-lg sm:px-8">
                  <p className="mb-6 text-center font-mono text-xs tracking-wider text-emerald-400 uppercase">{phase}</p>
                  <div className="relative pt-2 pb-14">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[36px] right-[16.6%] left-[16.6%] h-1 -translate-y-1/2 rounded-full border-t-2 border-dashed border-slate-700"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-[36px] left-[16.6%] h-1 -translate-y-1/2 rounded-full bg-gradient-to-r from-sky-400 via-teal-400 to-emerald-400"
                      style={{ width: `${66.8 * warpProgress}%` }}
                    />

                    <div className="relative z-10 grid grid-cols-3 items-start gap-2">
                      <div className="flex flex-col items-center gap-1.5 text-center">
                        <div className="flex size-14 items-center justify-center rounded-2xl border-2 border-sky-400/50 bg-slate-900 text-sky-300">
                          <MonitorIcon className="size-7" />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-200">Website Login</span>
                      </div>

                      <div className="flex flex-col items-center gap-1.5 text-center">
                        <div
                          className="flex size-14 items-center justify-center rounded-2xl border-2 border-teal-400/60 bg-slate-900 text-teal-300"
                          style={{
                            transform: `rotate(${Math.round(morphT * 360)}deg) scale(${morphT > 0 && morphT < 1 ? 1.15 : 1})`,
                          }}
                        >
                          <FingerprintIcon className="size-7" />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-200">Hash Engine</span>
                      </div>

                      <div className="flex flex-col items-center gap-1.5 text-center">
                        <div
                          className={`flex size-14 items-center justify-center rounded-2xl border-2 transition-all ${
                            dbPulse
                              ? "scale-115 border-emerald-400 bg-emerald-950 text-emerald-300 ring-4 ring-emerald-400/25"
                              : "border-emerald-500/40 bg-slate-900 text-emerald-400/80"
                          }`}
                        >
                          <DatabaseIcon className="size-7" />
                        </div>
                        <span className="text-[11px] font-semibold text-slate-200">Database</span>
                      </div>
                    </div>

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-0 z-20"
                      style={{
                        left: `${leftPct}%`,
                        opacity,
                        transform: `translateX(-50%) scale(${scale})`,
                      }}
                    >
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-[10px] font-bold tracking-wide text-teal-300 uppercase">
                          {morphT < 0.15 ? "Plaintext" : morphT < 0.9 ? "Morphing…" : "SHA-256 Hash"}
                        </span>
                        <span className="inline-block rounded-xl border-2 border-teal-400/80 bg-teal-950/95 px-3 py-1 font-mono text-xs font-bold text-teal-100 shadow-lg">
                          {morphT < 0.05 ? `"${morphed}"` : morphed}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })() : (
              <div className="grid min-w-0 grid-cols-1 gap-4">
                <div className="grid gap-3 rounded-2xl border bg-muted/25 p-4 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
                  <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                      <MonitorIcon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase">You Typed on Website</p>
                      <p className="truncate font-mono text-xs text-muted-foreground line-through">{chosenPassword}</p>
                    </div>
                  </div>
                  <ArrowRightIcon className="mx-auto hidden size-4 text-primary sm:block" />
                  <div className="flex items-center gap-3 rounded-xl border bg-card p-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                      <FingerprintIcon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase">Turned Into SHA-256</p>
                      <p className="truncate font-mono text-xs font-bold text-primary">{storedHash.slice(0, 14)}…</p>
                    </div>
                  </div>
                  <ArrowRightIcon className="mx-auto hidden size-4 text-primary sm:block" />
                  <div className="flex items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                      <DatabaseIcon className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold text-emerald-700 uppercase dark:text-emerald-300">Saved in Database</p>
                      <p className="text-xs font-semibold">Username + Hash only</p>
                    </div>
                  </div>
                </div>

                <DatabaseSpreadsheet
                  title="users (Website Database)"
                  badge={
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-medium text-white">
                      Real password is NOT stored!
                    </span>
                  }
                  rows={[
                    { username: QUIZ_USERNAME, hash: storedHash, highlight: "emerald" },
                    { username: "Sarah Lee", hash: "8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92", muted: true },
                  ]}
                />

                {unlockedStep === 2 ? (
                  <div>
                    <Button
                      type="button"
                      size="lg"
                      data-guide-target="stage-0"
                      data-guide-title="Step 2 · Saved!"
                      data-guide-tip="Your password is now stored as a hash in the Excel database. Click Now Try Logging In!"
                      data-guide-action="Show me"
                      onClick={() => {
                        setUnlockedStep(3)
                        scrollToIntroStep("intro-step-3")
                      }}
                    >
                      Now Try Logging In
                      <ArrowDownIcon />
                    </Button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </>
      ) : null}

      {/* STEP 3: Realistic Website Login Form --(Connected Arrow)--> Live Hash Comparison */}
      {unlockedStep >= 3 ? (
        <>
          <div className="flex justify-center text-primary/60" aria-hidden="true">
            <ArrowDownIcon className="size-5" />
          </div>
          <div id="intro-step-3" className="grid min-w-0 grid-cols-1 gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-primary">
              <Badge variant={unlockedStep === 3 ? "default" : "secondary"} className="gap-1">
                <LogInIcon className="size-3" />
                {matched ? "✓ " : ""}3. Log in &amp; compare
              </Badge>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center">
              <MockBrowserWindow
                url="https://myaccount.example/login"
                badge={matched ? "Logged In ✓" : "Login Page"}
                badgeVariant={matched ? "default" : "secondary"}
              >
                <div className="grid gap-4">
                  <div className="grid place-items-center gap-1 text-center">
                    <div className="flex size-10 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                      <MonitorIcon className="size-5" />
                    </div>
                    <h3 className="text-base font-bold">Sign in to your account</h3>
                  </div>
                  <form onSubmit={(e) => void handleLogin(e)} className="grid gap-3">
                    <div className="grid gap-1">
                      <Label htmlFor="intro-login-user" className="text-xs">
                        Username
                      </Label>
                      <div className="relative">
                        <UserIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="intro-login-user"
                          value={QUIZ_USERNAME}
                          readOnly
                          className="h-10 cursor-not-allowed bg-muted/40 pl-9 text-sm font-medium"
                        />
                      </div>
                    </div>
                    <div className="grid gap-1">
                      <Label htmlFor="intro-login-pass" className="text-xs">
                        Password
                      </Label>
                      <div className="relative">
                        <KeyRoundIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="intro-login-pass"
                          data-guide-target={!matched && !loginAttempt ? "stage-0" : undefined}
                          data-guide-title="Step 3 · Type Password"
                          data-guide-tip={`Type "${chosenPassword}" into the Password box below (or try a wrong one!) so we can compare hashes!`}
                          data-guide-action="Show me"
                          value={loginAttempt}
                          disabled={matched}
                          onChange={(e) => {
                            setLoginAttempt(e.target.value)
                            setMismatch(false)
                            setAttemptHash("")
                          }}
                          placeholder={`Type "${chosenPassword}" (or a wrong one!)`}
                          autoComplete="off"
                          className="h-10 pl-9 font-mono text-sm placeholder:font-sans placeholder:text-xs"
                        />
                      </div>
                    </div>
                    {!matched ? (
                      <Button
                        type="submit"
                        size="lg"
                        data-guide-target={loginAttempt ? "stage-0" : undefined}
                        data-guide-title="Step 3 · Log In"
                        data-guide-tip="Click Log In to watch the server hash what you typed and compare it with the database!"
                        data-guide-action="Show me"
                        className="h-10 w-full"
                        disabled={!loginAttempt}
                      >
                        <LogInIcon />
                        Log In
                      </Button>
                    ) : (
                      <Alert variant="success">
                        <ShieldCheckIcon />
                        <AlertTitle>Welcome back, {QUIZ_USERNAME}!</AlertTitle>
                        <AlertDescription>Your hashes matched 100% — login approved.</AlertDescription>
                      </Alert>
                    )}
                  </form>
                </div>
              </MockBrowserWindow>

              {/* Visual Connecting Arrow */}
              <div className="flex flex-col items-center justify-center gap-1 py-1" aria-hidden="true">
                <div
                  className={`flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-[11px] font-bold shadow-xs transition-colors ${
                    hashesMatch
                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : mismatch
                        ? "border-destructive/60 bg-destructive/10 text-destructive"
                        : "border-primary/50 bg-primary/10 text-primary"
                  }`}
                >
                  <span>{hashesMatch ? "Hashes match!" : mismatch ? "Mismatch!" : "Hashes & checks"}</span>
                  <ArrowRightIcon className="hidden size-4 lg:block" />
                  <ArrowDownIcon className="size-4 lg:hidden" />
                </div>
              </div>

              <div className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border bg-muted/25 p-4">
                <div className="grid min-w-0 grid-cols-1 gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <DatabaseIcon className="size-4 text-primary" />
                    Behind the scenes: Server compares hashes
                  </div>

                  <div className="grid gap-1.5">
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase">
                      1. Row grabbed from Database for “{QUIZ_USERNAME}”:
                    </p>
                    <DatabaseSpreadsheet
                      title="users (Database Lookup)"
                      rows={[{ username: QUIZ_USERNAME, hash: storedHash, highlight: hashesMatch ? "emerald" : "teal" }]}
                    />
                  </div>

                  <div
                    className={`rounded-xl border-2 p-3 ${
                      !attemptHash
                        ? "border-dashed border-border bg-card/60"
                        : hashesMatch
                          ? "border-emerald-500/70 bg-emerald-500/10"
                          : "border-destructive/60 bg-destructive/10"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase">
                        2. Hash of what you typed:
                      </p>
                      {attemptHash ? (
                        <Badge variant={hashesMatch ? "default" : "destructive"} className="text-[10px]">
                          {hashesMatch ? "✓ 100% Identical Match" : "✗ Different Hash"}
                        </Badge>
                      ) : null}
                    </div>
                    <code
                      className={`mt-1 block break-all font-mono text-[11px] font-semibold ${
                        hashesMatch
                          ? "text-emerald-700 dark:text-emerald-300"
                          : attemptHash
                            ? "text-destructive"
                            : "text-muted-foreground"
                      }`}
                    >
                      {attemptHash || "Click Log In to hash your input and compare…"}
                    </code>
                    {hashesMatch ? (
                      <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                        <CheckCircle2Icon className="size-4 shrink-0" />
                        <span>Database Hash === Your Login Hash → Access Granted!</span>
                      </div>
                    ) : mismatch ? (
                      <p className="mt-1.5 text-xs text-destructive">
                        Even 1 wrong character makes a totally different hash! Try{" "}
                        <code className="rounded bg-background px-1 font-mono font-semibold">{chosenPassword}</code>.
                      </p>
                    ) : null}
                  </div>
                </div>

                {matched && !completed ? (
                  <Button
                    type="button"
                    size="lg"
                    data-guide-target="stage-0"
                    data-guide-title="Nice Work!"
                    data-guide-tip="Click Unlock Level 1 below to put the 3 password steps in order yourself!"
                    data-guide-action="Show me"
                    className="h-auto min-h-10 w-full whitespace-normal py-2 text-center"
                    onClick={onComplete}
                  >
                    Unlock Level 1: Put the Steps in Order!
                    <ArrowDownIcon />
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// LEVEL 1: Compact 3-Step Full-Card Drag & Drop with Full-Width Example Meta!
// ---------------------------------------------------------------------------

function PipelineStepIcon({ iconName }: { iconName: PipelineStepItem["iconName"] }) {
  switch (iconName) {
    case "computer":
      return (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
          <MonitorIcon className="size-4" />
        </span>
      )
    case "hash":
      return (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
          <FingerprintIcon className="size-4" />
        </span>
      )
    case "vault":
      return (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <DatabaseIcon className="size-4" />
        </span>
      )
  }
}

function SortablePipelineCard({
  item,
  index,
  total,
  status,
  onMove,
}: {
  item: PipelineStepItem
  index: number
  total: number
  status: "idle" | "correct" | "wrong"
  onMove: (from: number, to: number) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })
  const style = {
    transform: CSS.Transform.toString(transform ? { ...transform, x: 0 } : null),
    transition,
  }
  const rightSpot = status !== "idle" && item.order === index + 1

  return (
    <div className="grid min-w-0 grid-cols-1 gap-1">
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        className={`flex cursor-grab touch-none items-center gap-2.5 rounded-xl border px-3 py-2.5 transition-colors select-none active:cursor-grabbing ${
          isDragging
            ? "z-20 border-primary bg-primary/10 shadow-lg ring-2 ring-primary/40"
            : status === "correct"
              ? "border-emerald-500/50 bg-emerald-500/10"
              : status === "wrong" && !rightSpot
                ? "border-amber-500/50 bg-amber-500/10"
                : "bg-card hover:border-primary/40 hover:bg-muted/35"
        }`}
      >
        <GripVerticalIcon className="size-4 shrink-0 text-muted-foreground/60" />
        <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary tabular-nums">
          {index + 1}
        </div>
        <PipelineStepIcon iconName={item.iconName} />

        {/* Responsive title + full-width metadata example bar */}
        <div className="grid min-w-0 flex-1 gap-1.5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1.35fr)] lg:items-center lg:gap-4">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">{item.title}</p>
            <p className="text-xs text-muted-foreground">
              {status === "correct" ? item.annotation : item.subtitle}
            </p>
          </div>
          <code className="block w-full rounded-lg border bg-muted/60 px-2.5 py-1.5 font-mono text-[11px] break-all text-foreground">
            {item.example}
          </code>
        </div>

        <div className="flex shrink-0 flex-col gap-1 sm:flex-row" onPointerDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            disabled={index === 0 || status === "correct"}
            onClick={() => onMove(index, index - 1)}
            aria-label={`Move ${item.title} up`}
            className="rounded-md border bg-background p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
          >
            <ArrowUpIcon className="size-3.5" />
          </button>
          <button
            type="button"
            disabled={index === total - 1 || status === "correct"}
            onClick={() => onMove(index, index + 1)}
            aria-label={`Move ${item.title} down`}
            className="rounded-md border bg-background p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
          >
            <ArrowDownIcon className="size-3.5" />
          </button>
        </div>
      </div>

      {index < total - 1 ? (
        <div className="flex justify-center text-primary/60" aria-hidden="true">
          <ArrowDownIcon className="size-4" />
        </div>
      ) : null}
    </div>
  )
}

export function LevelStoragePipeline({
  completed,
  onComplete,
}: {
  completed?: boolean
  onComplete: () => void
}) {
  const [order, setOrder] = useState<string[]>(INITIAL_SCRAMBLED_PIPELINE)
  const [status, setStatus] = useState<"idle" | "correct" | "wrong">("idle")
  const [tries, setTries] = useState(0)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const orderedItems = order
    .map((id) => STORAGE_PIPELINE_STEPS.find((s) => s.id === id)!)
    .filter(Boolean)

  function handleDragEnd(event: DragEndEvent) {
    if (status === "correct") return
    const { active, over } = event
    if (over && active.id !== over.id) {
      setOrder((items) => {
        const oldIndex = items.indexOf(String(active.id))
        const newIndex = items.indexOf(String(over.id))
        return arrayMove(items, oldIndex, newIndex)
      })
      setStatus("idle")
    }
  }

  function moveItem(from: number, to: number) {
    if (status === "correct") return
    setOrder((items) => arrayMove(items, from, to))
    setStatus("idle")
  }

  function checkOrder() {
    const expected = ["type", "hash", "store"]
    const isCorrect = order.every((id, idx) => id === expected[idx])
    setTries((t) => t + 1)
    if (isCorrect) {
      setStatus("correct")
      launchConfettiFromElement(containerRef.current)
      toast.success("Order locked in!", { description: "Now let's see how hackers steal hashes from a database." })
    } else {
      setStatus("wrong")
      if (containerRef.current && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        animate(containerRef.current, {
          translateX: [-6, 6, -4, 4, 0],
          duration: 380,
          ease: "outQuad",
        })
      }
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <MascotCallout
        character="locky"
        mood={status === "correct" ? "celebrating" : status === "wrong" ? "thinking" : "happy"}
        speaker="Locky the Padlock"
      >
        {status === "correct"
          ? "Spot on! Type password → Turn into hash → Save username & hash in the database. Now let's see what happens when a website gets breached!"
          : status === "wrong"
            ? "Almost! Think about what you just saw: Type password first, hash it second, save to database last!"
            : "Now put the 3 steps in order! Drag any bar below (or tap the arrows) from top to bottom."}
      </MascotCallout>

      <VisualPipelineDiagram />

      <div ref={containerRef} className="grid gap-1">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={order} strategy={verticalListSortingStrategy}>
            {orderedItems.map((item, idx) => (
              <SortablePipelineCard
                key={item.id}
                item={item}
                index={idx}
                total={orderedItems.length}
                status={status}
                onMove={moveItem}
              />
            ))}
          </SortableContext>
        </DndContext>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {status !== "correct" ? (
            <Button type="button" size="lg" data-guide-target="stage-1" onClick={checkOrder}>
              <CheckCircle2Icon />
              Check my order
            </Button>
          ) : !completed ? (
            <Button
              type="button"
              size="lg"
              data-guide-target="stage-1"
              data-guide-title="Level 1 Complete!"
              data-guide-tip="Awesome! Click Unlock Level 2 to see how SQL Injection steals hashes from a database."
              data-guide-action="Unlock Level 2"
              className="h-auto min-h-10 max-w-full whitespace-normal py-2 text-center"
              onClick={onComplete}
            >
              Unlock Level 2: The SQL Injection Breach
              <ArrowDownIcon />
            </Button>
          ) : null}
          {status === "wrong" ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setOrder(INITIAL_SCRAMBLED_PIPELINE)
                setStatus("idle")
              }}
            >
              <RotateCcwIcon />
              Reset
            </Button>
          ) : null}
        </div>
        {tries > 0 && status !== "correct" ? (
          <span className="text-xs text-muted-foreground">Bars in amber are in the wrong spot.</span>
        ) : null}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// LEVEL 2: Real-Looking ShopFast Login Page + SQL Injection Breach (Sam Davies)
// ---------------------------------------------------------------------------

export function LevelSqlInjection({
  targetPassword,
  completed,
  onComplete,
}: {
  targetPassword: string
  completed?: boolean
  onComplete: () => void
}) {
  const [payload] = useState("' OR '1'='1' --")
  const [dumped, setDumped] = useState(false)
  const [samSha1, setSamSha1] = useState("")
  const [sarahSha1, setSarahSha1] = useState("")
  const dumpRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    void shaHex("SHA-1", targetPassword).then(setSamSha1)
    void shaHex("SHA-1", "123456").then(setSarahSha1)
  }, [targetPassword])

  function runSqlInjection(e: React.FormEvent) {
    e.preventDefault()
    setDumped(true)
    setTimeout(() => {
      launchConfettiFromElement(dumpRef.current)
    }, 100)
    toast.warning("Database dumped via SQL Injection!", {
      description: `You stole ${QUIZ_USERNAME}'s SHA-1 hash from ShopFast's database!`,
    })
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <MascotCallout
        character="hoodie"
        mood={dumped ? "typing" : "scheming"}
        speaker="Hoodie the Hacker"
      >
        {dumped ? (
          <>
            <strong>DATABASE DUMPED!</strong> Because <em>ShopFast</em> didn't protect its login form from{" "}
            <strong>SQL Injection</strong>, the database handed over <strong>{QUIZ_USERNAME}'s password hash</strong>!
            Next up, let's reverse that hash and log in as {QUIZ_USERNAME}!
          </>
        ) : (
          <>
            How do hackers steal password hashes from a website? One classic attack is <strong>SQL Injection</strong> —
            typing special database code into a poorly coded login form. We've prefilled the attack in the ShopFast
            login page below. Click <strong>Sign in</strong> to see what the database leaks!
          </>
        )}
      </MascotCallout>

      <LinkedInHashLeakCard />

      <MockBrowserWindow url="https://shopfast.example/login" badge="Vulnerable Login" badgeVariant="destructive">
        <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2 lg:items-center">
          <div className="mx-auto grid w-full max-w-sm gap-4">
            <div className="grid place-items-center gap-1 text-center">
              <div className="flex size-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <ShoppingBagIcon className="size-5" />
              </div>
              <h3 className="text-lg font-bold">Sign in to ShopFast</h3>
              <p className="text-xs text-muted-foreground">Prefilled with a classic SQL injection payload</p>
            </div>
            <form onSubmit={runSqlInjection} className="grid gap-3">
              <div className="grid gap-1">
                <Label htmlFor="sqli-user" className="text-xs">
                  Username
                </Label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="sqli-user"
                    value={payload}
                    readOnly
                    className="h-10 cursor-not-allowed bg-muted/40 pl-9 font-mono text-sm"
                  />
                </div>
              </div>
              <div className="grid gap-1">
                <Label htmlFor="sqli-pass" className="text-xs">
                  Password
                </Label>
                <div className="relative">
                  <KeyRoundIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input id="sqli-pass" value="••••••••" readOnly className="h-10 cursor-not-allowed bg-muted/40 pl-9 font-mono text-sm" />
                </div>
              </div>
              <Button
                type="submit"
                size="lg"
                variant="destructive"
                data-guide-target={!dumped ? "stage-2" : undefined}
                data-guide-title="Run SQL Injection"
                data-guide-tip="Click the red Sign in button to fire the prefilled SQL injection and dump ShopFast's database!"
                data-guide-action="Point to button"
                className="mt-1 h-10 w-full"
              >
                <LogInIcon />
                Sign in (Run SQL Injection)
              </Button>
            </form>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-3">
            {/* Beginner-Friendly Multi-Line Annotated SQL Block */}
            <div className="grid min-w-0 grid-cols-1 gap-2 rounded-xl border bg-slate-950 p-4 font-mono text-xs text-slate-200">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold text-amber-400 uppercase">
                <TerminalIcon className="size-3.5" />
                What the broken database runs (SQL):
              </div>
              <pre className="max-w-full overflow-x-auto break-words leading-relaxed whitespace-pre-wrap">
                <span className="font-bold text-sky-400">SELECT</span>
                {"\n  "}
                <span className="font-semibold text-white">username</span>
                <span className="text-slate-400">,   -- e.g. "Sam Davies" (username column in users table)</span>
                {"\n  "}
                <span className="font-semibold text-emerald-400">sha1_hash</span>
                <span className="text-slate-400">   -- e.g. hash of "sunshine" (hash column in users table)</span>
                {"\n"}
                <span className="font-bold text-sky-400">FROM</span>
                {"\n  "}
                <span className="font-semibold text-teal-300">users</span>
                <span className="text-slate-400">       -- the database table holding all user accounts</span>
                {"\n"}
                <span className="font-bold text-sky-400">WHERE</span>
                {"\n  "}
                <span className="text-white">username = </span>
                <span className="text-emerald-400">'</span>
                <span className="rounded bg-amber-500/25 px-1 font-bold text-amber-300">{payload}</span>
                <span className="text-emerald-400">'</span>
                <span className="text-slate-500 line-through"> AND password = '...'</span>
              </pre>
              <div className="grid gap-1 border-t border-slate-800 pt-2 font-sans text-[11px] text-slate-300">
                <p>
                  <strong className="text-amber-300">Why it breaks:</strong>{" "}
                  <code className="text-amber-200">'1'='1'</code> is <em>always true</em>, and{" "}
                  <code className="text-amber-200">--</code> turns the password check into a comment so the database
                  ignores it and dumps every row!
                </p>
              </div>
            </div>

            {/* Excel-style Database Table Sneak Peek */}
            <DatabaseSpreadsheet
              title="ShopFast · users table (Sneak Peek)"
              hashColumnLabel="sha1_hash"
              badge={<span className="text-[10px] font-normal opacity-90">Locked until breached</span>}
              rows={[
                { username: QUIZ_USERNAME, hash: "•••••••••••••••••••• (hidden hash)" },
                { username: "Sarah Lee", hash: "•••••••••••••••••••• (hidden hash)", muted: true },
              ]}
            />
          </div>
        </div>
      </MockBrowserWindow>

      {dumped ? (
        <div ref={dumpRef} className="grid min-w-0 grid-cols-1 gap-4">
          <DatabaseSpreadsheet
            title="LEAKED · ShopFast users table"
            hashColumnLabel="sha1_hash"
            tone="breached"
            badge={
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-medium text-white">
                Dumped via SQL Injection!
              </span>
            }
            rows={[
              { username: QUIZ_USERNAME, hash: samSha1, highlight: "red" },
              { username: "Sarah Lee", hash: sarahSha1, muted: true },
            ]}
          />

          {!completed ? (
            <div>
              <Button
                type="button"
                size="lg"
                data-guide-target="stage-2"
                data-guide-title="Hash Stolen!"
                data-guide-tip={`Now click Unlock Level 3 to crack ${QUIZ_USERNAME}'s stolen SHA-1 hash!`}
                data-guide-action="Unlock Level 3"
                className="h-auto min-h-10 max-w-full whitespace-normal py-2 text-center"
                onClick={onComplete}
              >
                Unlock Level 3: Crack {QUIZ_USERNAME}'s Hash &amp; Log In!
                <ArrowDownIcon />
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// LEVEL 3: Crack Sam Davies's Stolen Hash & Log In on True ShopFast Login Page!
// ---------------------------------------------------------------------------

export function LevelCrackAndLogin({
  targetPassword,
  completed,
  onComplete,
}: {
  targetPassword: string
  completed?: boolean
  onComplete: () => void
}) {
  const [stolenHash, setStolenHash] = useState("")
  const [hashInput, setHashInput] = useState("")
  const [cracking, setCracking] = useState(false)
  const [crackedPlaintext, setCrackedPlaintext] = useState<string | null>(null)
  const [crackedSource, setCrackedSource] = useState<string>("")
  const [loginPassword, setLoginPassword] = useState("")
  const [loginError, setLoginError] = useState("")
  const [loggedIn, setLoggedIn] = useState(false)
  const loginCardRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    void shaHex("SHA-1", targetPassword).then((digest) => {
      setStolenHash(digest)
      setHashInput(digest)
    })
  }, [targetPassword])

  const [scanRows, setScanRows] = useState<{ word: string; hash: string; state: "pending" | "checking" | "miss" | "match" }[]>([])
  const scanTimersRef = useRef<number[]>([])

  useEffect(() => {
    return () => {
      scanTimersRef.current.forEach((t) => window.clearTimeout(t))
    }
  }, [])

  function copyHash() {
    if (!stolenHash) return
    void navigator.clipboard.writeText(stolenHash)
    toast.success(`Copied ${QUIZ_USERNAME}'s SHA-1 hash`)
  }

  async function crackHash(e?: React.FormEvent) {
    e?.preventDefault()
    const digest = hashInput.trim()
    if (!digest || cracking) return
    setCracking(true)
    scanTimersRef.current.forEach((t) => window.clearTimeout(t))
    scanTimersRef.current = []

    try {
      const res = await postReverseHash(digest, "sha1")
      if (res.error) {
        toast.error("Could not reverse hash", { description: errorMessage(res.error, res.message) })
        setCracking(false)
        return
      }
      if (res.found && res.plaintext) {
        const foundWord = res.plaintext
        const decoys = ["123456", "password", "qwerty", "iloveyou", "monkey", "dragon"].filter(
          (w) => w.toLowerCase() !== foundWord.toLowerCase()
        )
        const words = [...decoys.slice(0, 5), foundWord]
        const hashes = await Promise.all(words.map((w) => shaHex("SHA-1", w)))
        const initial = words.map((word, idx) => ({
          word,
          hash: hashes[idx],
          state: "pending" as const,
        }))

        const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        if (reduced) {
          setScanRows(
            initial.map((r, i) => ({ ...r, state: i === initial.length - 1 ? "match" : "miss" }))
          )
          setCrackedPlaintext(foundWord)
          setCrackedSource(res.source || "Rainbow Table")
          setCracking(false)
          return
        }

        setScanRows(initial)
        const stepMs = 260
        initial.forEach((_, idx) => {
          scanTimersRef.current.push(
            window.setTimeout(() => {
              setScanRows((prev) =>
                prev.map((row, rIdx) => {
                  if (rIdx < idx) return { ...row, state: "miss" }
                  if (rIdx === idx) return { ...row, state: "checking" }
                  return row
                })
              )
            }, idx * stepMs)
          )
        })

        scanTimersRef.current.push(
          window.setTimeout(() => {
            setScanRows((prev) =>
              prev.map((row, rIdx) => ({
                ...row,
                state: rIdx === prev.length - 1 ? "match" : "miss",
              }))
            )
            setCrackedPlaintext(foundWord)
            setCrackedSource(res.source || "Rainbow Table")
            setCracking(false)
            toast.success(`Match found! Plaintext is "${foundWord}"`, {
              description: `Now sign in as ${QUIZ_USERNAME} on the ShopFast login page below!`,
            })
          }, initial.length * stepMs + 140)
        )
      } else {
        setCracking(false)
        toast.warning("Not found in rainbow tables", {
          description: `Make sure you pasted ${QUIZ_USERNAME}'s full 40-character SHA-1 hash.`,
        })
      }
    } catch {
      setCracking(false)
      toast.error("Could not reverse hash")
    }
  }

  function attemptLogin(e: React.FormEvent) {
    e.preventDefault()
    if (loginPassword.trim().toLowerCase() === targetPassword.trim().toLowerCase()) {
      setLoggedIn(true)
      setLoginError("")
      launchConfettiFromElement(loginCardRef.current)
      toast.success(`ACCESS GRANTED — Signed in as ${QUIZ_USERNAME}!`, {
        description: "Now let's see what happens if this password was reused on other sites!",
      })
    } else {
      setLoginError(`Incorrect password! Crack ${QUIZ_USERNAME}'s hash above first, then enter the plaintext password here.`)
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <MascotCallout
        character="locky"
        mood={loggedIn ? "alarmed" : "thinking"}
        speaker="Locky the Padlock"
      >
        {loggedIn ? (
          <>
            <strong>ACCOUNT COMPROMISED!</strong> Even though the database only leaked a <strong>hash</strong>, a
            rainbow table reversed it back to{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono font-semibold">{targetPassword}</code> in
            milliseconds. That's why <strong>StablePass</strong> checks rainbow tables before letting you use a password!
          </>
        ) : (
          <>
            We stole <strong>{QUIZ_USERNAME}'s hash</strong> from the database! Your mission:{" "}
            <strong>1) Reverse the hash</strong> into plaintext using a rainbow table, then{" "}
            <strong>2) Sign in as {QUIZ_USERNAME}</strong> on the ShopFast login page below!
          </>
        )}
      </MascotCallout>

      <VisualHashFlowDiagram mode="reverse" />

      <div className="grid min-w-0 grid-cols-1 gap-3 rounded-2xl border bg-muted/30 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <DatabaseIcon className="size-3.5 text-primary" />
            Step 1: Reverse {QUIZ_USERNAME}'s Stolen Hash
          </span>
          <a
            href="https://md5decrypt.net/en/Sha1/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            Try external rainbow table (md5decrypt.net)
            <ExternalLinkIcon className="size-3" />
          </a>
        </div>

        <div className="grid gap-2 rounded-xl border bg-background p-3 font-mono text-xs sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-4">
          <div className="whitespace-nowrap">
            <span className="text-muted-foreground">Username: </span>
            <strong className="text-foreground">{QUIZ_USERNAME}</strong>
          </div>
          <div className="min-w-0 break-all sm:truncate">
            <span className="text-muted-foreground">SHA-1 Hash: </span>
            <strong className="text-primary">{stolenHash}</strong>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={copyHash} className="w-fit">
            <CopyIcon className="size-3.5" />
            Copy Hash
          </Button>
        </div>

        <form onSubmit={crackHash} className="flex flex-col gap-2 sm:flex-row">
          <Input
            value={hashInput}
            onChange={(e) => setHashInput(e.target.value)}
            placeholder={`Paste ${QUIZ_USERNAME}'s SHA-1 hash…`}
            autoComplete="off"
            className="h-10 font-mono text-xs sm:text-sm"
          />
          <Button
            type="submit"
            data-guide-target={!crackedPlaintext ? "stage-3" : undefined}
            data-guide-title="Step 1 · Reverse Hash"
            data-guide-tip={`Click Reverse Hash to crack ${QUIZ_USERNAME}'s stolen SHA-1 hash back into plaintext!`}
            data-guide-action="Point to Reverse"
            className="h-10 shrink-0"
            disabled={cracking || !hashInput.trim()}
          >
            {cracking ? <Loader2Icon className="animate-spin" /> : <UnlockIcon />}
            {cracking ? "Reversing…" : "Reverse Hash"}
          </Button>
        </form>

        {/* Animated Excel Rainbow-Table Scanner */}
        {scanRows.length > 0 ? (
          <div className="w-full min-w-0 overflow-hidden rounded-xl border-2 border-emerald-700/40 bg-card shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-700 px-3 py-1.5 font-mono text-xs font-semibold text-white dark:bg-emerald-800">
              <span className="flex items-center gap-1.5">
                <DatabaseIcon className="size-3.5" />
                rainbow_table.xlsx — Hashing &amp; Comparing Words
              </span>
              <span className="text-[10px] font-normal opacity-90">
                {cracking ? "Scanning rows…" : "Match found!"}
              </span>
            </div>
            <div className="overflow-x-auto bg-background">
              <table className="w-full border-collapse text-left font-mono text-[11px]">
                <thead>
                  <tr className="bg-muted/80 text-center text-[10px] font-bold text-muted-foreground">
                    <th className="w-7 border border-border px-1 py-0.5"></th>
                    <th className="border border-border px-2 py-0.5">A</th>
                    <th className="border border-border px-2 py-0.5">B</th>
                    <th className="border border-border px-2 py-0.5">C</th>
                  </tr>
                  <tr className="bg-muted/45 font-bold text-foreground">
                    <td className="border border-border bg-muted/80 px-1 py-1 text-center text-[10px] text-muted-foreground">1</td>
                    <td className="border border-border px-2 py-1">word</td>
                    <td className="border border-border px-2 py-1">sha1(word)</td>
                    <td className="border border-border px-2 py-1 whitespace-nowrap">match?</td>
                  </tr>
                </thead>
                <tbody>
                  {scanRows.map((row, idx) => (
                    <tr
                      key={row.word}
                      className={`transition-colors ${
                        row.state === "match"
                          ? "bg-emerald-500/15"
                          : row.state === "checking"
                            ? "bg-amber-500/15"
                            : row.state === "miss"
                              ? "opacity-55"
                              : "opacity-40"
                      }`}
                    >
                      <td className="border border-border bg-muted/80 px-1 py-1 text-center text-[10px] font-bold text-muted-foreground">
                        {idx + 2}
                      </td>
                      <td className="border border-border px-2 py-1 font-semibold whitespace-nowrap text-foreground">
                        {row.word}
                      </td>
                      <td className="border border-border px-2 py-1 break-all text-muted-foreground">
                        {row.state === "pending" ? "…" : row.hash}
                      </td>
                      <td className="border border-border px-2 py-1 font-bold whitespace-nowrap">
                        {row.state === "match" ? (
                          <span className="text-emerald-700 dark:text-emerald-300">✓ MATCH!</span>
                        ) : row.state === "checking" ? (
                          <span className="text-amber-700 dark:text-amber-300">Hashing…</span>
                        ) : row.state === "miss" ? (
                          <span className="text-destructive">✗ No</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {crackedPlaintext ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs">
            <span>
              Reversed via <strong>{crackedSource}</strong> → Plaintext:{" "}
              <code className="rounded bg-background px-1.5 py-0.5 font-mono font-bold text-foreground">
                {crackedPlaintext}
              </code>
            </span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              data-guide-target={crackedPlaintext && !loginPassword && !loggedIn ? "stage-3" : undefined}
              data-guide-title="Step 2 · Fill Password"
              data-guide-tip={`Cracked! Click "Fill into Login Form" to put "${crackedPlaintext}" into the ShopFast login below!`}
              data-guide-action="Point to Fill"
              className="h-7 text-xs"
              onClick={() => setLoginPassword(crackedPlaintext)}
            >
              Fill into Login Form
            </Button>
          </div>
        ) : null}
      </div>

      {/* Step 2: Persistent ShopFast Login Page (stays visible with success state!) */}
      <div ref={loginCardRef} className="min-w-0">
        <MockBrowserWindow
          url="https://shopfast.example/login"
          badge={loggedIn ? `Signed In as ${QUIZ_USERNAME} ✓` : "Step 2 · Login Page"}
          badgeVariant={loggedIn ? "destructive" : "secondary"}
        >
          <div className="mx-auto grid w-full min-w-0 max-w-md grid-cols-1 gap-4">
            <div className="grid min-w-0 grid-cols-1 place-items-center gap-1 text-center">
              <div
                className={`flex size-11 items-center justify-center rounded-2xl ${
                  loggedIn
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-primary/15 text-primary"
                }`}
              >
                <ShoppingBagIcon className="size-5" />
              </div>
              <h3 className="break-words text-base font-bold sm:text-lg">
                {loggedIn ? `ShopFast — Signed in as ${QUIZ_USERNAME}` : "Sign in to ShopFast"}
              </h3>
              <p className="text-xs text-muted-foreground">
                {loggedIn
                  ? "Login succeeded using the password reversed from the stolen hash!"
                  : `Enter the cracked password to log in as ${QUIZ_USERNAME}`}
              </p>
            </div>
            <form onSubmit={attemptLogin} className="grid min-w-0 grid-cols-1 gap-3">
              <div className="grid min-w-0 grid-cols-1 gap-1">
                <Label htmlFor="login-username" className="text-xs">
                  Username
                </Label>
                <div className="relative min-w-0">
                  <UserIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="login-username"
                    value={QUIZ_USERNAME}
                    readOnly
                    className="h-10 w-full cursor-not-allowed bg-muted/40 pl-9 font-medium"
                  />
                </div>
              </div>
              <div className="grid min-w-0 grid-cols-1 gap-1">
                <Label htmlFor="login-password" className="text-xs">
                  Password
                </Label>
                <div className="relative min-w-0">
                  <KeyRoundIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="login-password"
                    value={loginPassword}
                    disabled={loggedIn}
                    onChange={(e) => {
                      setLoginPassword(e.target.value)
                      setLoginError("")
                    }}
                    placeholder={`Enter ${QUIZ_USERNAME}'s cracked password…`}
                    autoComplete="off"
                    className="h-10 w-full pl-9 font-mono text-sm placeholder:font-sans placeholder:text-xs"
                  />
                </div>
              </div>
              {loginError ? <p className="text-xs text-destructive">{loginError}</p> : null}
              {!loggedIn ? (
                <Button
                  type="submit"
                  size="lg"
                  data-guide-target={crackedPlaintext && Boolean(loginPassword) ? "stage-3" : undefined}
                  data-guide-title="Step 2 · Sign In!"
                  data-guide-tip={`Now click Sign in as ${QUIZ_USERNAME} to complete the account takeover demo!`}
                  data-guide-action="Show me"
                  className="mt-1 h-auto min-h-10 w-full whitespace-normal py-2 text-center"
                  disabled={!loginPassword.trim()}
                >
                  <LogInIcon />
                  Sign in as {QUIZ_USERNAME}
                </Button>
              ) : (
                <div className="grid min-w-0 grid-cols-1 gap-3 pt-1">
                  <Alert variant="success" className="min-w-0">
                    <ShieldCheckIcon />
                    <AlertTitle>Login Succeeded — Welcome back, {QUIZ_USERNAME}!</AlertTitle>
                    <AlertDescription>
                      You signed straight into {QUIZ_USERNAME}'s ShopFast account using only a leaked hash and a rainbow
                      table.
                    </AlertDescription>
                  </Alert>
                  {!completed ? (
                    <Button
                      type="button"
                      size="lg"
                      data-guide-target="stage-3"
                      data-guide-title="Account Compromised!"
                      data-guide-tip="Click Unlock Level 4 to see the domino effect when a password is reused on other websites."
                      data-guide-action="Show me"
                      className="h-auto min-h-10 w-full whitespace-normal py-2 text-center"
                      onClick={onComplete}
                    >
                      Unlock Level 4: The Domino Effect (Password Reuse)
                      <ArrowDownIcon className="shrink-0" />
                    </Button>
                  ) : null}
                </div>
              )}
            </form>
          </div>
        </MockBrowserWindow>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// LEVEL 4: The Domino Effect — Reusing Sam Davies + Cracked Password Across Sites
// ---------------------------------------------------------------------------

const ACCOUNTS = [
  { id: "shop", name: "ShopFast", url: "shopfast.example", icon: ShoppingBagIcon, note: "Already hacked in Level 3" },
  { id: "email", name: "Personal Email", url: "fastmail.example", icon: MailIcon, note: "Can reset every other account!" },
  { id: "bank", name: "Online Banking", url: "mybank.example", icon: CreditCardIcon, note: "Cards & savings" },
  { id: "social", name: "Social Media", url: "chirper.example", icon: Share2Icon, note: "Private messages & identity" },
]

type AccountAttemptState = {
  typed: string
  status: "idle" | "typing" | "hacked" | "blocked"
}

export function LevelCredentialStuffing({
  targetPassword,
  completed,
  onComplete,
}: {
  targetPassword: string
  completed?: boolean
  onComplete: () => void
}) {
  const [accountStates, setAccountStates] = useState<Record<string, AccountAttemptState>>({
    shop: { typed: targetPassword, status: "hacked" },
    email: { typed: "", status: "idle" },
    bank: { typed: "", status: "idle" },
    social: { typed: "", status: "idle" },
  })
  const [phase, setPhase] = useState<"ready" | "attacking" | "hacked" | "retesting" | "fixed">("ready")
  const [selectedFix, setSelectedFix] = useState<string | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const timersRef = useRef<number[]>([])

  function clearTimers() {
    timersRef.current.forEach((t) => window.clearTimeout(t))
    timersRef.current = []
  }

  useEffect(() => clearTimers, [])

  function runTypewriterWave(mode: "attack" | "retest") {
    clearTimers()
    const targets = ["email", "bank", "social"]
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    const finalStatus = mode === "attack" ? "hacked" : "blocked"

    if (reduced) {
      setAccountStates({
        shop: { typed: targetPassword, status: "hacked" },
        email: { typed: targetPassword, status: finalStatus },
        bank: { typed: targetPassword, status: finalStatus },
        social: { typed: targetPassword, status: finalStatus },
      })
      setPhase(mode === "attack" ? "hacked" : "fixed")
      if (mode === "retest") {
        launchConfettiFromElement(stageRef.current)
      }
      return
    }

    setPhase(mode === "attack" ? "attacking" : "retesting")
    setAccountStates({
      shop: { typed: targetPassword, status: "hacked" },
      email: { typed: "", status: "idle" },
      bank: { typed: "", status: "idle" },
      social: { typed: "", status: "idle" },
    })

    const charDelay = 75
    const pauseBetweenSites = 340
    let cursorMs = 120

    targets.forEach((siteId, siteIdx) => {
      // Mark typing start
      timersRef.current.push(
        window.setTimeout(() => {
          setAccountStates((prev) => ({
            ...prev,
            [siteId]: { typed: "", status: "typing" },
          }))
        }, cursorMs)
      )

      // Type each character of targetPassword one by one
      for (let c = 1; c <= targetPassword.length; c += 1) {
        const slice = targetPassword.slice(0, c)
        cursorMs += charDelay
        timersRef.current.push(
          window.setTimeout(() => {
            setAccountStates((prev) => ({
              ...prev,
              [siteId]: { typed: slice, status: "typing" },
            }))
          }, cursorMs)
        )
      }

      // Submit & reveal result (LOGGED IN! or FAILED / BLOCKED!)
      cursorMs += 180
      timersRef.current.push(
        window.setTimeout(() => {
          setAccountStates((prev) => ({
            ...prev,
            [siteId]: { typed: targetPassword, status: finalStatus },
          }))

          if (siteIdx === targets.length - 1) {
            if (mode === "attack") {
              setPhase("hacked")
              toast.error("All 4 accounts compromised!", {
                description: `${QUIZ_USERNAME} + "${targetPassword}" worked on every single site.`,
              })
            } else {
              setPhase("fixed")
              launchConfettiFromElement(stageRef.current)
              toast.success("Attack blocked on all 3 sites!", {
                description: `"${targetPassword}" failed everywhere — unique passwords stopped the domino effect.`,
              })
            }
          }
        }, cursorMs)
      )

      cursorMs += pauseBetweenSites
    })
  }

  function pickFix(id: string) {
    setSelectedFix(id)
    if (id === "unique") {
      runTypewriterWave("retest")
    }
  }

  const fixed = phase === "fixed"
  const botRunning = phase === "attacking" || phase === "retesting"
  const botDone = phase === "hacked" || phase === "retesting" || phase === "fixed"

  return (
    <div ref={stageRef} className="grid min-w-0 grid-cols-1 gap-5">
      <MascotCallout
        character={fixed ? "locky" : "hoodie"}
        mood={fixed ? "celebrating" : botRunning ? "typing" : "scheming"}
        speaker={fixed ? "Locky the Padlock" : "Hoodie the Hacker"}
      >
        {fixed ? (
          <>
            <strong>Every single retry failed!</strong> You just watched Hoodie type{" "}
            <code className="rounded bg-muted px-1 font-mono">{targetPassword}</code> into Email, Banking, and Social
            Media — and get <strong>Access Denied</strong> on every one because each account has its own unique password!
          </>
        ) : phase === "retesting" ? (
          <>
            <strong>Testing your fix…</strong> Watch Hoodie's bot type{" "}
            <code className="rounded bg-muted px-1 font-mono">{targetPassword}</code> into each site again now that{" "}
            {QUIZ_USERNAME} uses unique passwords!
          </>
        ) : phase === "hacked" ? (
          <>
            <strong>4 accounts unlocked with ONE stolen password!</strong> Because {QUIZ_USERNAME} reused{" "}
            <code className="rounded bg-muted px-1 font-mono">{QUIZ_USERNAME}</code> +{" "}
            <code className="rounded bg-muted px-1 font-mono">{targetPassword}</code> everywhere, my bot typed them right
            into Email, Bank, and Social Media! Pick the right fix below and watch me try again.
          </>
        ) : (
          <>
            We just cracked <strong>{QUIZ_USERNAME}'s</strong> ShopFast login. Watch my bot type that{" "}
            <strong>exact same username and password</strong> into his other websites one by one!
          </>
        )}
      </MascotCallout>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-2.5 text-xs">
        <span className="font-semibold text-destructive">Stolen Login Being Typed Everywhere:</span>
        <div className="flex flex-wrap items-center gap-3 font-mono">
          <span>
            Username: <strong className="text-foreground">{QUIZ_USERNAME}</strong>
          </span>
          <span>
            Password: <strong className="text-foreground">{targetPassword}</strong>
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {ACCOUNTS.map((acc) => {
          const st = accountStates[acc.id] ?? { typed: "", status: "idle" }
          const isTyping = st.status === "typing"
          const isHacked = st.status === "hacked"
          const isBlocked = st.status === "blocked"

          return (
            <div
              key={acc.id}
              className={`grid gap-2.5 rounded-2xl border-2 p-4 transition-all ${
                isTyping
                  ? "border-amber-500/70 bg-amber-500/10 shadow-sm"
                  : isBlocked
                    ? "border-emerald-500/55 bg-emerald-500/10"
                    : isHacked
                      ? "border-destructive/60 bg-destructive/10"
                      : "border-border bg-card"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <acc.icon
                    className={`size-5 shrink-0 ${
                      isTyping
                        ? "text-amber-600 dark:text-amber-400"
                        : isBlocked
                          ? "text-emerald-600 dark:text-emerald-400"
                          : isHacked
                            ? "text-destructive"
                            : "text-muted-foreground"
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-tight">{acc.name}</p>
                    <p className="flex items-center gap-1 truncate font-mono text-[10px] text-muted-foreground">
                      <GlobeIcon className="size-2.5 shrink-0" />
                      {acc.url}/login
                    </p>
                  </div>
                </div>
                <Badge
                  variant={isBlocked ? "default" : isHacked ? "destructive" : "secondary"}
                  className="shrink-0 text-[10px]"
                >
                  {isTyping
                    ? "Typing…"
                    : isBlocked
                      ? "FAILED · Blocked ✓"
                      : isHacked
                        ? "LOGGED IN!"
                        : "Waiting…"}
                </Badge>
              </div>

              <div className="grid gap-1 rounded-xl border bg-background/85 px-3 py-2 font-mono text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">User:</span>
                  <span className="truncate font-semibold text-foreground">{QUIZ_USERNAME}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Pass:</span>
                  <span
                    className={`truncate font-semibold ${
                      isTyping
                        ? "text-amber-700 dark:text-amber-300"
                        : isBlocked
                          ? "text-emerald-600 dark:text-emerald-400"
                          : isHacked
                            ? "text-destructive"
                            : "text-muted-foreground"
                    }`}
                  >
                    {isTyping ? (
                      <>
                        {st.typed}
                        <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-primary align-middle" />
                      </>
                    ) : isBlocked ? (
                      `${st.typed} → Access Denied ✗`
                    ) : isHacked ? (
                      `${st.typed} → Matched!`
                    ) : (
                      "••••••••"
                    )}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {isBlocked ? "Protected by a unique password — attacker locked out!" : acc.note}
              </p>
            </div>
          )
        })}
      </div>

      {phase === "ready" || phase === "attacking" ? (
        <div>
          <Button
            type="button"
            size="lg"
            variant="destructive"
            data-guide-target={phase === "ready" ? "stage-4" : undefined}
            data-guide-title="Launch Credential Stuffing"
            data-guide-tip={`Click to watch Hoodie type ${QUIZ_USERNAME} + "${targetPassword}" into all 4 websites!`}
            data-guide-action="Point to button"
            onClick={() => runTypewriterWave("attack")}
            disabled={botRunning}
          >
            {botRunning ? <Loader2Icon className="animate-spin" /> : <BotIcon />}
            {botRunning ? `Typing "${targetPassword}" into each site…` : "Try Same Login on All 4 Websites"}
          </Button>
        </div>
      ) : null}

      {botDone && !fixed && phase !== "retesting" ? (
        <div
          className="grid gap-3"
          data-guide-target="stage-4"
          data-guide-title="Pick the Defence!"
          data-guide-tip="Pick the right fix — Hoodie's bot will immediately re-run and fail on every site!"
          data-guide-action="Point to options"
        >
          <p className="text-sm font-semibold">How should {QUIZ_USERNAME} stop one leak from unlocking all accounts?</p>
          <div className="grid gap-2">
            {[
              {
                id: "reuse-strong",
                title: "Use ONE strong 20-character password on every website",
                wrong: "If even one website is breached or phished, attackers STILL unlock all your other accounts!",
              },
              {
                id: "tweak",
                title: "Add the website name to the end (e.g. sunshineBank, sunshineMail)",
                wrong: "Attackers immediately spot the pattern and guess your other variants in seconds!",
              },
              {
                id: "unique",
                title: "Use a unique, random password for every website (saved in a password manager)",
                wrong: "",
              },
            ].map((opt) => {
              const pickedWrong = selectedFix === opt.id && opt.id !== "unique"
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => pickFix(opt.id)}
                  className={`grid gap-1 rounded-xl border p-3.5 text-left transition-colors ${
                    pickedWrong
                      ? "border-destructive/50 bg-destructive/10"
                      : "bg-card hover:border-primary hover:bg-primary/5"
                  }`}
                >
                  <span className="text-sm font-medium">{opt.title}</span>
                  {pickedWrong ? <span className="text-xs text-destructive">{opt.wrong}</span> : null}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      {fixed && !completed ? (
        <div>
          <Button
            type="button"
            size="lg"
            data-guide-target="stage-4"
            data-guide-title="Domino Effect Stopped!"
            data-guide-tip="Click Unlock Level 5 to sort 12 real-world password traps!"
            data-guide-action="Unlock Level 5"
            className="h-auto min-h-10 max-w-full whitespace-normal py-2 text-center"
            onClick={onComplete}
          >
            Unlock Level 5: Spot the Hacker Bait (12 Traps)
            <ArrowDownIcon />
          </Button>
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// LEVEL 5: Spot the Hacker Bait (12 Cards — Buckets on Top, Translucent Chip Drag)
// ---------------------------------------------------------------------------

function DraggableBaitCard({ card }: { card: HackerBaitCard }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: card.id })
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined

  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/25 p-4 text-center sm:p-5">
      <span className="text-xs font-medium text-muted-foreground">
        Drag just the password chip up into a bucket above (or tap a bucket)
      </span>
      <div
        ref={setNodeRef}
        style={style}
        data-guide-target="stage-5"
        {...attributes}
        {...listeners}
        className={`inline-flex max-w-full cursor-grab touch-none items-center gap-2 rounded-xl border-2 border-primary/60 bg-card/95 px-3.5 py-2.5 shadow-sm transition-shadow active:cursor-grabbing sm:px-4 ${
          isDragging ? "z-50 scale-105 bg-card/75 opacity-80 shadow-xl ring-2 ring-primary/50 backdrop-blur-md" : "hover:border-primary hover:shadow-md"
        }`}
      >
        <GripVerticalIcon className="size-4 shrink-0 text-primary/70" />
        <code className="break-all font-mono text-sm font-bold text-foreground sm:text-lg">
          {card.password}
        </code>
      </div>
    </div>
  )
}

function DropBucket({
  id,
  title,
  subtitle,
  tone,
  onClick,
}: {
  id: "cracked" | "safe"
  title: string
  subtitle: string
  tone: "destructive" | "success"
  onClick: () => void
}) {
  const { isOver, setNodeRef } = useDroppable({ id })

  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onClick}
      className={`grid gap-1 rounded-2xl border-2 p-4 text-left transition-all ${
        tone === "destructive"
          ? isOver
            ? "scale-[1.02] border-destructive bg-destructive/15"
            : "border-destructive/40 bg-destructive/5 hover:bg-destructive/10"
          : isOver
            ? "scale-[1.02] border-emerald-500 bg-emerald-500/15"
            : "border-emerald-500/40 bg-emerald-500/5 hover:bg-emerald-500/10"
      }`}
    >
      <div className="flex items-center gap-2">
        {tone === "destructive" ? (
          <ShieldAlertIcon className="size-5 shrink-0 text-destructive" />
        ) : (
          <ShieldCheckIcon className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        )}
        <span className="text-sm font-semibold">{title}</span>
      </div>
      <span className="text-xs text-muted-foreground">{subtitle}</span>
    </button>
  )
}

export function LevelHackerBait({
  completed,
  onComplete,
}: {
  completed?: boolean
  onComplete: () => void
}) {
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<{ card: HackerBaitCard; correct: boolean }[]>([])
  const [lastFeedback, setLastFeedback] = useState<{ card: HackerBaitCard; correct: boolean } | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const currentCard = HACKER_BAIT_CARDS[index]
  const finished = index >= HACKER_BAIT_CARDS.length
  const correctCount = answers.filter((a) => a.correct).length

  function classify(choice: "cracked" | "safe") {
    if (!currentCard) return
    const correct = currentCard.bucket === choice
    const entry = { card: currentCard, correct }
    setAnswers((prev) => [...prev, entry])
    setLastFeedback(entry)
    const nextIdx = index + 1
    setIndex(nextIdx)
    if (nextIdx >= HACKER_BAIT_CARDS.length) {
      launchConfettiFromElement(stageRef.current)
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const overId = event.over?.id
    if (overId === "cracked" || overId === "safe") {
      classify(overId)
    }
  }

  return (
    <div ref={stageRef} className="grid min-w-0 grid-cols-1 gap-5">
      <MascotCallout
        character="locky"
        mood={finished ? "celebrating" : lastFeedback?.correct === false ? "thinking" : "happy"}
        speaker="Locky the Padlock"
      >
        {finished
          ? `Round complete! You spotted ${correctCount} of ${HACKER_BAIT_CARDS.length} across all 7 Pattern Pillars, Compliance (NIST/OWASP/CISA/NCSC), Guessing Time, and Overview checks!`
          : "Test your eye across 12 real-world traps — from policy masks and keyboard walks to NIST/OWASP compliance and offline guessing time. Drag the password chip up into the right bucket!"}
      </MascotCallout>

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Card {Math.min(index + 1, HACKER_BAIT_CARDS.length)} of {HACKER_BAIT_CARDS.length}
        </span>
        <span className="font-medium text-foreground">{correctCount} correct so far</span>
      </div>
      <Progress value={(index / HACKER_BAIT_CARDS.length) * 100} className="h-2" />

      {!finished && currentCard ? (
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="grid min-w-0 grid-cols-1 gap-4 overflow-hidden">
            <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
              <DropBucket
                id="cracked"
                title="Cracked in Seconds"
                subtitle="Predictable pattern, walk, short length, or compliance fail"
                tone="destructive"
                onClick={() => classify("cracked")}
              />
              <DropBucket
                id="safe"
                title="Hacker-Proof"
                subtitle="Long, unpredictable, high entropy, passes standards"
                tone="success"
                onClick={() => classify("safe")}
              />
            </div>
            <DraggableBaitCard card={currentCard} />
          </div>
        </DndContext>
      ) : null}

      {lastFeedback ? (
        <Alert variant={lastFeedback.correct ? "success" : "warning"}>
          {lastFeedback.correct ? <ShieldCheckIcon /> : <ShieldAlertIcon />}
          <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {lastFeedback.correct ? "Spot on!" : "Tricky one!"} —{" "}
              <code className="break-all font-mono">{lastFeedback.card.password}</code>
            </span>
            <Badge variant="outline" className="text-[10px]">
              {lastFeedback.card.category}
            </Badge>
          </AlertTitle>
          <AlertDescription>
            <strong>{lastFeedback.card.patternTag}:</strong> {lastFeedback.card.explanation}
          </AlertDescription>
        </Alert>
      ) : null}

      {finished ? (
        <div className="grid gap-3">
          <div className="grid gap-2 sm:grid-cols-2">
            {answers.map(({ card, correct }) => (
              <div
                key={card.id}
                className={`rounded-xl border p-3 text-xs ${
                  correct ? "border-emerald-500/30 bg-emerald-500/5" : "border-amber-500/30 bg-amber-500/5"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <code className="truncate font-mono font-semibold">{card.password}</code>
                  <Badge variant={card.bucket === "safe" ? "default" : "destructive"} className="shrink-0 text-[10px]">
                    {card.bucket === "safe" ? "Safe" : "Cracked"}
                  </Badge>
                </div>
                <p className="mt-1 font-medium text-primary">{card.category}</p>
                <p className="mt-0.5 text-muted-foreground">{card.explanation}</p>
              </div>
            ))}
          </div>
          {!completed ? (
            <div>
              <Button
                type="button"
                size="lg"
                data-guide-target="stage-5"
                data-guide-title="Ready for the Boss!"
                data-guide-tip="Click Unlock Final Level to face Hoodie's cracking rig and earn your PDF certificate!"
                data-guide-action="Unlock Boss Battle"
                className="h-auto min-h-10 max-w-full whitespace-normal py-2 text-center"
                onClick={onComplete}
              >
                Unlock Final Level: Boss Battle vs Hoodie!
                <ArrowDownIcon />
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// LEVEL 6: Boss Battle vs Hoodie — WITH FULL 4-PART SCORE BREAKDOWN & REASONS
// ---------------------------------------------------------------------------

type BossScoreBreakdown = {
  total: number
  capReason: string | null
  entropyPts: number
  entropyDetail: string
  compliancePts: number
  complianceDetail: string
  failedComplianceSources: string[]
  patternPts: number
  patternDetail: string
  failedPatternLabels: string[]
  guessingPts: number
  guessingDetail: string
}

function evaluateBossScore(result: AnalyzeResult): BossScoreBreakdown {
  const length = result.counts?.length ?? 0
  const entropy = result.entropyBits ?? 0
  const compliance = result.compliance ?? []
  const passedCompliance = compliance.filter((c) => c.passed).length
  const failedComplianceSources = Array.from(
    new Set(compliance.filter((c) => !c.passed).map((c) => c.source))
  )

  const groups = result.checkGroups ?? []
  const allChecks = groups.flatMap((g) => g.checks)
  const failedChecks = allChecks.filter((c) => !c.passed)
  const failedPatternLabels = failedChecks.slice(0, 4).map((c) => c.label)

  const ct = result.crackTimes
  const guessingVals = ct
    ? [ct.onlineThrottled, ct.onlineUnthrottled, ct.offlineFastHash, ct.offlineSlowHash]
    : []
  const passedGuessing = guessingVals.filter((v) => {
    const l = (v || "").toLowerCase()
    return l.includes("years") || l.includes("centuries")
  }).length

  const entropyPts = Math.min(35, Math.round((entropy / 80) * 35))
  const compliancePts = compliance.length ? Math.round((passedCompliance / compliance.length) * 25) : 0
  const patternPts = Math.max(0, 25 - failedChecks.length * 7)
  const guessingPts = guessingVals.length ? Math.round((passedGuessing / guessingVals.length) * 15) : 0

  let rawScore = entropyPts + compliancePts + patternPts + guessingPts
  let capReason: string | null = null
  if (length < 6) {
    rawScore = Math.min(rawScore, 15)
    capReason = "Score capped at 15 because the password is under 6 characters."
  } else if (entropy < 20) {
    rawScore = Math.min(rawScore, 20)
    capReason = "Score capped at 20 because effective entropy is under 20 bits."
  } else if (!result.strong && rawScore > 74) {
    rawScore = 74
    capReason = "Score capped at 74 until all core guidance & pattern checks pass."
  }

  return {
    total: Math.max(0, Math.min(100, rawScore)),
    capReason,
    entropyPts,
    entropyDetail: `${length} characters · ${entropy} bits effective entropy (target: 16+ chars & 80+ bits)`,
    compliancePts,
    complianceDetail:
      failedComplianceSources.length === 0
        ? `All ${compliance.length} guidance rules passed (NIST, OWASP, CISA, NCSC)`
        : `${passedCompliance} of ${compliance.length} passed — failed: ${failedComplianceSources.join(", ")}`,
    failedComplianceSources,
    patternPts,
    patternDetail:
      failedChecks.length === 0
        ? `All ${allChecks.length} local pattern checks passed (zero predictable tricks!)`
        : `${failedChecks.length} weakness${failedChecks.length === 1 ? "" : "es"} detected (-7 pts each): ${failedPatternLabels.join(", ")}${failedChecks.length > 4 ? "…" : ""}`,
    failedPatternLabels,
    guessingPts,
    guessingDetail: `${passedGuessing} of ${guessingVals.length || 4} attack models safe · Offline fast hash: ${ct?.offlineFastHash || "instant"}`,
  }
}

export function LevelBossBattle({
  completed,
  onVictory,
}: {
  completed?: boolean
  onVictory: () => void
}) {
  const [password, setPassword] = useState("")
  const [visible, setVisible] = useState(true)
  const [testing, setTesting] = useState(false)
  const [breakdown, setBreakdown] = useState<BossScoreBreakdown | null>(null)
  const [defeated, setDefeated] = useState(false)
  const boxRef = useRef<HTMLDivElement | null>(null)

  const score = breakdown?.total ?? null
  const hackerHp = score === null ? 100 : Math.max(0, 100 - Math.round((score / 85) * 100))

  async function testBossPassword(e?: React.FormEvent) {
    e?.preventDefault()
    if (!password || testing) return
    setTesting(true)
    try {
      const formData = new FormData()
      formData.append("password", password)
      const res = await postAnalyze(formData)
      if (res.error) {
        toast.error("Could not test password", { description: errorMessage(res.error, res.message) })
        return
      }
      const next = evaluateBossScore(res)
      setBreakdown(next)
      if (next.total >= 85) {
        setDefeated(true)
        launchConfettiFromElement(boxRef.current)
        toast.success(`Boss defeated! Score: ${next.total}/100`)
      }
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      <div className="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border bg-muted/30 p-4 sm:flex sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <HoodieHacker mood={defeated ? "defeated" : testing ? "typing" : "scheming"} className="size-16 shrink-0" />
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-destructive uppercase">
              <FlameIcon className="size-3.5" />
              Final Boss
            </p>
            <p className="text-base font-bold">Hoodie's Cracking Rig</p>
            <p className="text-xs text-muted-foreground">
              {defeated
                ? "Defeated! His GPU farm just overheated and gave up."
                : "Craft a password scoring 85 / 100 or higher to knock Hoodie's HP to 0! We'll show you the exact breakdown for every attempt."}
            </p>
          </div>
        </div>
        <div className="grid min-w-0 gap-1.5 sm:min-w-44">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span>Hoodie HP</span>
            <span className="tabular-nums">{hackerHp}%</span>
          </div>
          <Progress value={hackerHp} className="h-2.5" />
        </div>
      </div>

      <form onSubmit={testBossPassword} className="flex flex-col gap-2 sm:flex-row">
        <div ref={boxRef} className="relative min-w-0 flex-1">
          <Input
            data-guide-target={!password && !defeated ? "stage-6" : undefined}
            data-guide-title="Craft a Strong Password"
            data-guide-tip="Type a 16+ char random password or 4-word passphrase (e.g. Velvet-48-Quartz-ember!9) here!"
            data-guide-action="Point to box"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Craft an uncrackable test password (e.g. 4 random words + number + symbol)…"
            autoComplete="off"
            spellCheck={false}
            className={`h-11 pr-10 font-mono text-base placeholder:font-sans placeholder:text-sm ${visible ? "" : "password-mask"}`}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {visible ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
          </button>
        </div>
        <Button
          type="submit"
          size="lg"
          data-guide-target={password && !defeated ? "stage-6" : undefined}
          data-guide-title="Attack Hoodie!"
          data-guide-tip="Click Test Against Hoodie to see your 4-part score breakdown and knock Hoodie's HP to 0!"
          data-guide-action="Point to Test"
          className="h-11 shrink-0"
          disabled={!password || testing}
        >
          {testing ? <Loader2Icon className="animate-spin" /> : <ShieldCheckIcon />}
          {testing ? "Attacking…" : "Test Against Hoodie"}
        </Button>
      </form>

      {breakdown ? (
        <div className="grid gap-3">
          <Alert variant={defeated ? "success" : breakdown.total >= 60 ? "warning" : "destructive"}>
            {defeated ? <ShieldCheckIcon /> : <ShieldAlertIcon />}
            <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {defeated
                  ? "Certified Tank — Hoodie is defeated!"
                  : `Score: ${breakdown.total} / 100 — Hoodie is still standing!`}
              </span>
              <Badge variant={defeated ? "default" : "secondary"}>{breakdown.total} / 100</Badge>
            </AlertTitle>
            <AlertDescription>
              {breakdown.capReason
                ? breakdown.capReason
                : defeated
                  ? "Every pillar is rock solid — unlock your StablePass Certificate below!"
                  : "Check the 4 score reasons below to see exactly what to strengthen."}
            </AlertDescription>
          </Alert>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {[
              {
                title: "Entropy & Length",
                pts: breakdown.entropyPts,
                max: 35,
                detail: breakdown.entropyDetail,
                good: breakdown.entropyPts >= 28,
              },
              {
                title: "Compliance (NIST / OWASP / CISA / NCSC)",
                pts: breakdown.compliancePts,
                max: 25,
                detail: breakdown.complianceDetail,
                good: breakdown.failedComplianceSources.length === 0,
              },
              {
                title: "7-Pillar Pattern Checks",
                pts: breakdown.patternPts,
                max: 25,
                detail: breakdown.patternDetail,
                good: breakdown.failedPatternLabels.length === 0,
              },
              {
                title: "Guessing-Time Resilience",
                pts: breakdown.guessingPts,
                max: 15,
                detail: breakdown.guessingDetail,
                good: breakdown.guessingPts >= 12,
              },
            ].map((row) => (
              <div
                key={row.title}
                className={`grid gap-1 rounded-xl border p-3 text-xs ${
                  row.good ? "border-emerald-500/35 bg-emerald-500/5" : "border-amber-500/40 bg-amber-500/5"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-foreground">
                    {row.good ? (
                      <CheckCircle2Icon className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircleIcon className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                    {row.title}
                  </span>
                  <span className="shrink-0 font-mono font-bold tabular-nums">
                    {row.pts} / {row.max}
                  </span>
                </div>
                <p className="text-muted-foreground">{row.detail}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {defeated && breakdown && !completed ? (
        <div className="flex flex-wrap items-center gap-3">
          <LockyMascot mood="celebrating" className="size-14" />
          <Button
            type="button"
            size="lg"
            data-guide-target="stage-6"
            data-guide-title="Victory!"
            data-guide-tip="You defeated Hoodie! Click Unlock Your Certificate to claim your downloadable PDF!"
            data-guide-action="Claim Certificate"
            className="h-auto min-h-10 max-w-full whitespace-normal py-2 text-center"
            onClick={onVictory}
          >
            Unlock Your Certificate!
            <ArrowDownIcon />
          </Button>
        </div>
      ) : null}
    </div>
  )
}
