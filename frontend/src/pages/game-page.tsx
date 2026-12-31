/** Continuous Scrollytelling Password Security Quiz ("Crack the Vault") at /quiz. */

import { useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Link, useBlocker } from "react-router-dom"
import { animate } from "animejs"
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  AwardIcon,
  CheckCircle2Icon,
  DownloadIcon,
  Gamepad2Icon,
  RotateCcwIcon,
  SearchIcon,
  SparklesIcon,
  TrophyIcon,
} from "lucide-react"
import { toast } from "sonner"

import { StablePassLogo } from "@/components/brand-icons"
import {
  LockyMascot,
  ParallaxUniverseBackdrop,
} from "@/components/game/game-illustrations"
import { LockyClippyGuide } from "@/components/game/locky-clippy-guide"
import {
  LevelBossBattle,
  LevelCrackAndLogin,
  LevelCredentialStuffing,
  LevelHackerBait,
  LevelIntroDemo,
  LevelSqlInjection,
  LevelStoragePipeline,
} from "@/components/game/game-levels"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { downloadCertificatePdf } from "@/lib/certificate"
import { launchConfettiFromElement } from "@/lib/confetti"

type ChapterDef = {
  id: number
  shortTitle: string
  title: string
  subtitle: string
}

const CHAPTERS: ChapterDef[] = [
  {
    id: 0,
    shortTitle: "Intro · Passwords",
    title: "Intro · How Passwords & Logins Really Work",
    subtitle: "Sign up as Sam Davies, watch your password warp into a database hash, then log in to compare hashes.",
  },
  {
    id: 1,
    shortTitle: "1. Storage Order",
    title: "Level 1 · Put the Password Steps in Order",
    subtitle: "Drag and drop the 3 steps into the right order from top to bottom.",
  },
  {
    id: 2,
    shortTitle: "2. SQL Injection",
    title: "Level 2 · The Breach (SQL Injection & Hash Leak)",
    subtitle: "See how a misconfigured login form leaks Sam Davies's password hash — just like the 2012 LinkedIn hack.",
  },
  {
    id: 3,
    shortTitle: "3. Crack & Login",
    title: "Level 3 · Reverse Sam Davies's Hash & Log In",
    subtitle: "Turn Sam Davies's stolen SHA-1 hash back into plaintext with a rainbow table and sign in to his account.",
  },
  {
    id: 4,
    shortTitle: "4. Domino Effect",
    title: "Level 4 · Password Reuse Across Websites",
    subtitle: "Watch what happens when Sam Davies's exact cracked username & password are tried on other accounts.",
  },
  {
    id: 5,
    shortTitle: "5. Hacker Bait",
    title: "Level 5 · Spot the Hacker Bait (12 Real-World Traps)",
    subtitle: "Drag each password chip up into the right bucket across patterns, compliance, guessing time & overview.",
  },
  {
    id: 6,
    shortTitle: "6. Boss Battle",
    title: "Level 6 · Final Boss vs Hoodie",
    subtitle: "Use the live 4-part score breakdown to craft an 85+ password and unlock your official certificate!",
  },
]

const TARGET_PASSWORD = "sunshine"

export function GamePage() {
  const [maxUnlocked, setMaxUnlocked] = useState(0)
  const [activeStage, setActiveStage] = useState(0)
  const [completed, setCompleted] = useState(false)
  const [certificateDownloaded, setCertificateDownloaded] = useState(false)
  const [resetKey, setResetKey] = useState(0)
  const [recipientName, setRecipientName] = useState("")
  const [subheaderSlot, setSubheaderSlot] = useState<HTMLElement | null>(null)
  const victoryRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setSubheaderSlot(document.getElementById("app-subheader-slot"))
  }, [])

  const shouldWarnOnLeave = (maxUnlocked > 0 || completed) && !certificateDownloaded

  // Intercept in-app React Router navigation (Navbar, Back link, Browser Back/Forward) if certificate isn't downloaded yet
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      shouldWarnOnLeave && currentLocation.pathname !== nextLocation.pathname
  )

  // Intercept tab close / refresh / external URL change if certificate isn't downloaded yet
  useEffect(() => {
    if (!shouldWarnOnLeave) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [shouldWarnOnLeave])

  const dateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(new Date()),
    []
  )

  function scrollToElement(id: string) {
    const el = document.getElementById(id)
    if (!el) return
    const headerHeight = document.querySelector("header")?.getBoundingClientRect().height ?? 140
    const y = el.getBoundingClientRect().top + window.scrollY - (headerHeight + 16)
    window.scrollTo({ top: Math.max(0, y), behavior: "smooth" })
  }

  function unlockNext(nextStage: number) {
    setMaxUnlocked((prev) => Math.max(prev, nextStage))
    setActiveStage(nextStage)
    window.setTimeout(() => {
      const el = document.getElementById(`quiz-stage-${nextStage}`)
      if (el) {
        if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
          animate(el, {
            opacity: [0, 1],
            translateY: [28, 0],
            scale: [0.985, 1],
            duration: 520,
            ease: "outExpo",
          })
        }
        scrollToElement(`quiz-stage-${nextStage}`)
      }
    }, 60)
  }

  function unlockVictory() {
    setMaxUnlocked(CHAPTERS.length)
    setCompleted(true)
    window.setTimeout(() => {
      const el = document.getElementById("quiz-certificate")
      if (el) {
        if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
          animate(el, {
            opacity: [0, 1],
            translateY: [32, 0],
            duration: 600,
            ease: "outExpo",
          })
        }
        scrollToElement("quiz-certificate")
      }
      if (victoryRef.current) {
        launchConfettiFromElement(victoryRef.current)
      }
    }, 80)
  }

  function restartGame() {
    setMaxUnlocked(0)
    setActiveStage(0)
    setCompleted(false)
    setCertificateDownloaded(false)
    setResetKey((k) => k + 1)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  async function downloadCertificate() {
    await downloadCertificatePdf({
      recipientName: recipientName.trim() || "StablePass Graduate",
      dateLabel,
    })
    setCertificateDownloaded(true)
    toast.success("Certificate downloaded!", {
      description: "Your StablePass PDF certificate has been saved.",
    })
  }

  // Track which stage is currently in view as the user scrolls through the continuous story
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const raw = entry.target.getAttribute("data-stage-index")
            if (raw !== null) {
              setActiveStage(Number(raw))
            }
          }
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: 0.05 }
    )

    for (let i = 0; i <= Math.min(maxUnlocked, CHAPTERS.length - 1); i += 1) {
      const el = document.getElementById(`quiz-stage-${i}`)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [maxUnlocked, resetKey])

  const progressPercent = completed ? 100 : Math.round((Math.min(maxUnlocked, CHAPTERS.length) / CHAPTERS.length) * 100)

  const progressBarContent = (
    <div className="quiz-no-print w-full border-t border-border/80 bg-background">
      <div className="mx-auto grid w-full max-w-6xl min-w-0 grid-cols-1 gap-1.5 px-4 py-2 sm:gap-2 sm:px-6 sm:py-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <Gamepad2Icon className="size-3.5 shrink-0 text-primary" />
            <span className="shrink-0 font-semibold text-foreground">Crack the Vault</span>
            <span className="text-muted-foreground">·</span>
            <span className="truncate text-muted-foreground tabular-nums">
              {completed
                ? `${CHAPTERS.length} / ${CHAPTERS.length} Complete`
                : `Stage ${Math.min(activeStage + 1, CHAPTERS.length)} / ${CHAPTERS.length}`}
              {!completed ? (
                <span className="sm:hidden"> · {CHAPTERS[Math.min(activeStage, CHAPTERS.length - 1)]?.shortTitle}</span>
              ) : null}
            </span>
          </div>
          <span className="shrink-0 font-semibold text-primary tabular-nums">{progressPercent}%</span>
        </div>

        <Progress value={progressPercent} className="h-1 sm:h-1.5" />

        {/* Mobile: compact 7-column step pills (zero horizontal overflow or scrollbar) */}
        <div className="grid grid-cols-7 gap-1 sm:hidden">
          {CHAPTERS.map((ch) => {
            const isCurrent = !completed && activeStage === ch.id
            const isDone = completed || ch.id < maxUnlocked
            const canClick = ch.id <= maxUnlocked || completed
            return (
              <button
                key={ch.id}
                type="button"
                disabled={!canClick}
                aria-label={ch.shortTitle}
                onClick={() => scrollToElement(`quiz-stage-${ch.id}`)}
                className={`rounded-md py-0.5 text-center text-[10px] font-semibold transition-colors ${
                  isCurrent
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : isDone
                      ? "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                      : "bg-muted/70 text-muted-foreground opacity-60"
                }`}
              >
                {isDone && !isCurrent ? "✓" : ch.id === 0 ? "Intro" : ch.id}
              </button>
            )
          })}
        </div>

        {/* Tablet/Desktop: full labelled stage pills */}
        <div className="hidden flex-wrap gap-1.5 sm:flex">
          {CHAPTERS.map((ch) => {
            const isCurrent = !completed && activeStage === ch.id
            const isDone = completed || ch.id < maxUnlocked
            const canClick = ch.id <= maxUnlocked || completed
            return (
              <button
                key={ch.id}
                type="button"
                disabled={!canClick}
                onClick={() => scrollToElement(`quiz-stage-${ch.id}`)}
                className={`shrink-0 rounded-md px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  isCurrent
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : isDone
                      ? "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                      : "bg-muted/60 text-muted-foreground opacity-60"
                }`}
              >
                {isDone && !isCurrent ? "✓ " : ""}
                {ch.shortTitle}
              </button>
            )
          })}
        </div>

        <LockyClippyGuide activeStage={activeStage} maxUnlocked={maxUnlocked} completed={completed} />
      </div>
    </div>
  )

  return (
    <div className="relative grid min-w-0 grid-cols-1 gap-5 pb-2">
      {/* Continuous Anime.js parallax universe */}
      <ParallaxUniverseBackdrop levelIndex={completed ? CHAPTERS.length : activeStage} />

      {/* Mount full-width sticky Crack the Vault bar cleanly inside <header> (zero 50vw overflow!) */}
      {subheaderSlot ? createPortal(progressBarContent, subheaderSlot) : progressBarContent}

      {/* Header Back link */}
      <div className="quiz-no-print relative z-10 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild className="-ml-2 text-muted-foreground hover:text-foreground">
          <Link to="/understand">
            <ArrowLeftIcon className="size-4" />
            Back to Understand
          </Link>
        </Button>
      </div>

      {/* Certificate Promise Banner */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/10 via-card/90 to-primary/10 px-4 py-3 shadow-xs backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
            <AwardIcon className="size-5" />
          </div>
          <div className="text-xs sm:text-sm">
            <p className="font-semibold text-foreground">
              Complete all stages to earn your official StablePass Certificate!
            </p>
            <p className="text-xs text-muted-foreground">
              Direct PDF download personalised with your name when you finish.
            </p>
          </div>
        </div>
        <Badge variant="outline" className="border-amber-500/40 bg-background/70 text-amber-700 dark:text-amber-300">
          Free · ~4 mins
        </Badge>
      </div>

      {/* Continuous Vertical Scrollytelling Storyline (Unlocked stages flow seamlessly!) */}
      <div key={resetKey} className="relative z-10 grid min-w-0 grid-cols-1 gap-0">
        {CHAPTERS.filter((ch) => ch.id <= maxUnlocked).map((ch, idx, visibleList) => {
          const isStageDone = completed || ch.id < maxUnlocked
          return (
            <div key={ch.id} className="grid min-w-0 grid-cols-1">
              <div id={`quiz-stage-${ch.id}`} data-stage-index={ch.id} className="min-w-0 scroll-mt-36">
                <Card
                  className={`relative min-w-0 overflow-hidden bg-card/92 shadow-md backdrop-blur-md transition-all ${
                    isStageDone ? "border-emerald-500/35" : "border-primary/35 ring-1 ring-primary/15"
                  }`}
                >
                  <CardHeader className="border-b bg-card/60">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-lg sm:text-2xl">{ch.title}</CardTitle>
                      {isStageDone ? (
                        <Badge variant="secondary" className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2Icon className="size-3.5" />
                          Completed
                        </Badge>
                      ) : (
                        <Badge variant="default">Current Stage</Badge>
                      )}
                    </div>
                    <CardDescription>{ch.subtitle}</CardDescription>
                  </CardHeader>
                  <CardContent className="min-w-0 pt-6">
                    {ch.id === 0 ? (
                      <LevelIntroDemo completed={isStageDone} onComplete={() => unlockNext(1)} />
                    ) : null}
                    {ch.id === 1 ? (
                      <LevelStoragePipeline completed={isStageDone} onComplete={() => unlockNext(2)} />
                    ) : null}
                    {ch.id === 2 ? (
                      <LevelSqlInjection
                        targetPassword={TARGET_PASSWORD}
                        completed={isStageDone}
                        onComplete={() => unlockNext(3)}
                      />
                    ) : null}
                    {ch.id === 3 ? (
                      <LevelCrackAndLogin
                        targetPassword={TARGET_PASSWORD}
                        completed={isStageDone}
                        onComplete={() => unlockNext(4)}
                      />
                    ) : null}
                    {ch.id === 4 ? (
                      <LevelCredentialStuffing
                        targetPassword={TARGET_PASSWORD}
                        completed={isStageDone}
                        onComplete={() => unlockNext(5)}
                      />
                    ) : null}
                    {ch.id === 5 ? (
                      <LevelHackerBait completed={isStageDone} onComplete={() => unlockNext(6)} />
                    ) : null}
                    {ch.id === 6 ? (
                      <LevelBossBattle completed={completed} onVictory={unlockVictory} />
                    ) : null}
                  </CardContent>
                </Card>
              </div>

              {/* Continuous glowing vertical circuit connector between unlocked stages */}
              {idx < visibleList.length - 1 || completed ? (
                <div className="flex flex-col items-center py-1" aria-hidden="true">
                  <div className="h-8 w-0.5 bg-gradient-to-b from-emerald-500/70 via-primary/60 to-primary/70" />
                  <div className="size-2.5 rounded-full bg-primary shadow-sm" />
                  <div className="h-8 w-0.5 bg-gradient-to-b from-primary/70 to-primary/30" />
                </div>
              ) : null}
            </div>
          )
        })}

        {/* Finale Certificate Section blooms smoothly at the end of the continuous journey */}
        {completed ? (
          <div id="quiz-certificate" ref={victoryRef} className="scroll-mt-36">
            <Card className="relative overflow-hidden border-2 border-primary/50 bg-card/95 shadow-xl backdrop-blur-md">
              <CardContent className="grid gap-6 py-8">
                <div className="grid place-items-center gap-3 text-center">
                  <LockyMascot mood="celebrating" className="size-20" />
                  <Badge className="gap-1.5 px-3 py-1">
                    <TrophyIcon className="size-3.5" />
                    All {CHAPTERS.length} Stages Complete!
                  </Badge>
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                    You Earned Your StablePass Certificate!
                  </h1>
                  <p className="max-w-lg text-sm text-muted-foreground">
                    Enter your name below to personalise your certificate, then download it directly as a PDF.
                  </p>
                </div>

                {/* Personalise Name + Direct PDF Download */}
                <div className="mx-auto flex w-full max-w-xl flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="grid flex-1 gap-1.5">
                    <Label htmlFor="cert-name" className="text-xs">
                      Your name on the certificate
                    </Label>
                    <Input
                      id="cert-name"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="e.g. Sam Davies"
                      className="h-10"
                    />
                  </div>
                  <Button
                    type="button"
                    size="lg"
                    data-guide-target={!certificateDownloaded ? "stage-cert" : undefined}
                    className="h-10 shrink-0"
                    onClick={() => void downloadCertificate()}
                  >
                    {certificateDownloaded ? <CheckCircle2Icon /> : <DownloadIcon />}
                    {certificateDownloaded ? "Certificate Downloaded ✓ (Save Again)" : "Download Certificate (PDF)"}
                  </Button>
                </div>

                {!certificateDownloaded ? (
                  <p className="quiz-no-print mx-auto flex max-w-xl items-center justify-center gap-1.5 text-center text-xs text-amber-700 dark:text-amber-300">
                    <AlertTriangleIcon className="size-3.5 shrink-0" />
                    Download your certificate before leaving — progress isn't saved, so leaving early means playing again.
                  </p>
                ) : null}

                {/* Clean Professional On-Screen Certificate Preview */}
                <div className="mx-auto w-full max-w-3xl rounded-2xl border-4 border-primary bg-background p-2.5 shadow-xl sm:p-3.5">
                  <div className="relative overflow-hidden rounded-xl border border-amber-500/60 bg-gradient-to-br from-primary/5 via-background to-amber-500/10 p-5 sm:p-10">
                    <span className="pointer-events-none absolute top-2.5 left-2.5 size-5 rounded-tl border-t-2 border-l-2 border-primary" />
                    <span className="pointer-events-none absolute top-2.5 right-2.5 size-5 rounded-tr border-t-2 border-r-2 border-primary" />
                    <span className="pointer-events-none absolute bottom-2.5 left-2.5 size-5 rounded-bl border-b-2 border-l-2 border-primary" />
                    <span className="pointer-events-none absolute right-2.5 bottom-2.5 size-5 rounded-br border-r-2 border-b-2 border-primary" />

                    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
                      <div className="flex items-center gap-2.5">
                        <StablePassLogo className="size-10 shrink-0" />
                        <div>
                          <p className="text-base font-extrabold tracking-tight text-primary">StablePass</p>
                          <p className="text-[11px] text-muted-foreground">A tool used to keep your passwords safe.</p>
                        </div>
                      </div>
                      <Badge variant="outline" className="border-primary/30 bg-primary/5 text-primary">
                        stablepass.com
                      </Badge>
                    </div>

                    <div className="grid place-items-center gap-2.5 py-7 text-center">
                      <span className="text-[11px] font-bold tracking-[0.2em] text-amber-700 uppercase dark:text-amber-400">
                        Certificate of Completion
                      </span>
                      <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                        Password Security Fundamentals
                      </h2>
                      <p className="mt-1 text-xs text-muted-foreground">This certificate is proudly presented to</p>
                      <p className="max-w-full break-words border-b-2 border-amber-500 px-6 pb-1.5 font-serif text-2xl font-bold text-primary sm:px-8 sm:text-4xl">
                        {recipientName.trim() || "StablePass Graduate"}
                      </p>
                      <p className="mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        for successfully completing the interactive <strong>StablePass Password Security Quiz</strong>,
                        demonstrating practical understanding of password hashing, SQL injection hash leaks,
                        rainbow-table defence, credential stuffing prevention, and strong password creation.
                      </p>
                      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                        {[
                          "Password Hashing",
                          "SQL Injection Awareness",
                          "Rainbow Table Defence",
                          "Credential Stuffing Prevention",
                          "Pattern & Compliance Checks",
                          "Strong Password Creation",
                        ].map((skill) => (
                          <Badge key={skill} variant="secondary" className="text-[10px]">
                            ✓ {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-4">
                      <div>
                        <p className="text-[10px] tracking-wider text-muted-foreground uppercase">Date Completed</p>
                        <p className="text-sm font-bold text-foreground">{dateLabel}</p>
                      </div>
                      <div className="flex size-12 items-center justify-center rounded-full border-2 border-amber-500 bg-amber-500/15 text-primary">
                        <AwardIcon className="size-6" />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="quiz-no-print flex justify-center pt-1">
                  <Button type="button" variant="outline" size="lg" onClick={restartGame}>
                    <RotateCcwIcon />
                    Try Again
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Separate Next-Steps Panel below Certificate */}
            <Card className="quiz-no-print mt-6 overflow-hidden border bg-card/95 shadow-md backdrop-blur-md">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg sm:text-xl">Put Your Skills Into Practice</CardTitle>
                <CardDescription>
                  Ready to protect your real accounts? Generate a rainbow-table-safe password or check your existing
                  ones.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col justify-between gap-3 rounded-xl border bg-muted/25 p-4">
                  <div className="grid gap-1">
                    <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                      <SparklesIcon className="size-4 text-primary" />
                      Generate a Real Password
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Build a strong, unique password or passphrase checked against rainbow tables and NIST/OWASP rules.
                    </p>
                  </div>
                  <Button asChild size="lg" className="w-full">
                    <Link to="/generate">
                      <SparklesIcon />
                      Generate a Real Password
                    </Link>
                  </Button>
                </div>
                <div className="flex flex-col justify-between gap-3 rounded-xl border bg-muted/25 p-4">
                  <div className="grid gap-1">
                    <p className="flex items-center gap-2 text-sm font-bold text-foreground">
                      <SearchIcon className="size-4 text-primary" />
                      Check Your Passwords
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Verify whether a password appears in known rainbow tables or leaked hash databases.
                    </p>
                  </div>
                  <Button asChild variant="outline" size="lg" className="w-full">
                    <Link to="/check">
                      <SearchIcon />
                      Check Your Passwords
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>

      {/* Leave-Page Warning Dialog when progress exists and Certificate has NOT been downloaded yet */}
      <Dialog
        open={blocker.state === "blocked"}
        onOpenChange={(open) => {
          if (!open && blocker.state === "blocked") {
            blocker.reset()
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <AlertTriangleIcon className="size-4" />
              </span>
              {completed ? "Leave before downloading your certificate?" : "Leave the quiz before finishing?"}
            </DialogTitle>
            <DialogDescription className="pt-1 leading-relaxed">
              {completed ? (
                <>
                  You haven't downloaded your <strong>StablePass Certificate</strong> yet. If you leave this page now,
                  you will need to <strong>play the quiz again</strong> to get your certificate.
                </>
              ) : (
                <>
                  Your quiz progress isn't saved on our servers. If you leave this page now, you will need to{" "}
                  <strong>play again from the start</strong> to earn and download your certificate.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:flex-wrap">
            {completed ? (
              <Button
                type="button"
                onClick={async () => {
                  await downloadCertificate()
                  if (blocker.state === "blocked") {
                    blocker.reset()
                  }
                }}
              >
                <DownloadIcon className="size-4" />
                Download Certificate (PDF)
              </Button>
            ) : null}
            <Button
              type="button"
              variant={completed ? "outline" : "default"}
              onClick={() => {
                if (blocker.state === "blocked") {
                  blocker.reset()
                }
              }}
            >
              {completed ? "Stay on Page" : "Stay & Keep Playing"}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (blocker.state === "blocked") {
                  blocker.proceed()
                }
              }}
            >
              Leave Anyway
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default GamePage
