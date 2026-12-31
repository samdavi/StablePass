/** Compact inline Locky guide docked inside the sticky progress bar + portal-mounted pixel-accurate pointer cursor. */

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { MousePointerClickIcon } from "lucide-react"

import { LockyMascot } from "@/components/game/game-illustrations"
import { Button } from "@/components/ui/button"

type GuideInfo = {
  title: string
  tip: string
  actionLabel: string
}

const FALLBACK_HINTS: Record<number, GuideInfo> = {
  0: {
    title: "Basic Overview",
    tip: "Click Play (or drag the slider) to watch plaintext morph into a SHA-256 hash, then continue to Sign Up!",
    actionLabel: "Show me",
  },
  1: {
    title: "Drag & Drop",
    tip: "Drag the 3 bars into the right order (or tap the ↑ ↓ arrows), then click Check my order.",
    actionLabel: "Show me",
  },
  2: {
    title: "SQL Injection",
    tip: "Click the red Sign in button to fire the prefilled SQL injection and dump ShopFast's database.",
    actionLabel: "Show me",
  },
  3: {
    title: "Crack & Log In",
    tip: "Click Reverse Hash to scan the Excel rainbow table, then sign in as Sam Davies below.",
    actionLabel: "Show me",
  },
  4: {
    title: "Domino Effect",
    tip: "Click the red button to watch Hoodie type Sam Davies's password into all 4 websites.",
    actionLabel: "Show me",
  },
  5: {
    title: "Hacker Bait",
    tip: "Drag the password chip UP into Cracked in Seconds or Hacker-Proof (or tap a bucket).",
    actionLabel: "Show me",
  },
  6: {
    title: "Boss Battle",
    tip: "Type a 16+ char random password or 4-word passphrase and click Test Against Hoodie to score 85+.",
    actionLabel: "Show me",
  },
}

function findCurrentTarget(activeStage: number, maxUnlocked: number, completed: boolean): HTMLElement | null {
  if (completed) {
    return document.querySelector<HTMLElement>('[data-guide-target="stage-cert"]')
  }
  const frontier = Math.min(maxUnlocked, 6)
  const candidates = Array.from(new Set([frontier, activeStage]))
  for (const idx of candidates) {
    const matches = Array.from(document.querySelectorAll<HTMLElement>(`[data-guide-target="stage-${idx}"]`))
    // Prefer the last matching visible control in that stage (the newest unlocked vertical step!)
    for (let i = matches.length - 1; i >= 0; i -= 1) {
      const el = matches[i]
      if (el.offsetParent !== null) {
        return el
      }
    }
  }
  return null
}

function scrollIntoViewAndWait(el: HTMLElement, onSettled: () => void) {
  const rect = el.getBoundingClientRect()
  const headerBottom = document.querySelector("header")?.getBoundingClientRect().bottom ?? 180
  const safeTop = headerBottom + 16
  const safeBottom = window.innerHeight - 60
  if (rect.top >= safeTop && rect.bottom <= safeBottom) {
    onSettled()
    return
  }

  const targetScrollY = Math.max(
    0,
    window.scrollY + rect.top - Math.max(safeTop + 24, window.innerHeight * 0.45)
  )
  window.scrollTo({ top: targetScrollY, behavior: "smooth" })

  let lastY = window.scrollY
  let stableFrames = 0
  let totalFrames = 0
  let rafId = 0

  const check = () => {
    totalFrames += 1
    if (Math.abs(window.scrollY - lastY) < 1) {
      stableFrames += 1
    } else {
      stableFrames = 0
      lastY = window.scrollY
    }
    if (stableFrames >= 4 || totalFrames >= 45) {
      onSettled()
      return
    }
    rafId = window.requestAnimationFrame(check)
  }
  rafId = window.requestAnimationFrame(check)
  return () => window.cancelAnimationFrame(rafId)
}

export function LockyClippyGuide({
  activeStage,
  maxUnlocked,
  completed,
}: {
  activeStage: number
  maxUnlocked: number
  completed: boolean
}) {
  const [liveHint, setLiveHint] = useState<GuideInfo>(FALLBACK_HINTS[0])
  const [highlightedEl, setHighlightedEl] = useState<HTMLElement | null>(null)
  const [boxRect, setBoxRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null)
  const hideTimerRef = useRef<number | null>(null)
  const cancelScrollRef = useRef<(() => void) | undefined>(undefined)

  useEffect(() => {
    const syncHint = () => {
      if (completed) {
        setLiveHint({
          title: "Certificate Ready",
          tip: "Enter your name and click Download Certificate (PDF) to save your certificate!",
          actionLabel: "Show me",
        })
        return
      }
      const el = findCurrentTarget(activeStage, maxUnlocked, completed)
      const fallback = FALLBACK_HINTS[Math.min(maxUnlocked, 6)] ?? FALLBACK_HINTS[0]
      if (el) {
        setLiveHint({
          title: el.getAttribute("data-guide-title") || fallback.title,
          tip: el.getAttribute("data-guide-tip") || fallback.tip,
          actionLabel: "Show me",
        })
      } else {
        setLiveHint(fallback)
      }
    }

    syncHint()
    const observer = new MutationObserver(syncHint)
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-guide-target", "data-guide-tip", "data-guide-title"],
    })
    return () => observer.disconnect()
  }, [activeStage, maxUnlocked, completed])

  // Dismiss spotlight immediately when advancing stages or clicking anywhere on the page
  useEffect(() => {
    setHighlightedEl(null)
  }, [activeStage, maxUnlocked, completed])

  useEffect(() => {
    if (!highlightedEl) {
      setBoxRect(null)
      return
    }
    let rafId = 0
    const track = () => {
      if (!document.body.contains(highlightedEl)) {
        setHighlightedEl(null)
        return
      }
      const r = highlightedEl.getBoundingClientRect()
      setBoxRect({ left: r.left, top: r.top, width: r.width, height: r.height })
      rafId = window.requestAnimationFrame(track)
    }
    rafId = window.requestAnimationFrame(track)

    const dismissOnInteract = () => setHighlightedEl(null)
    const armTimer = window.setTimeout(() => {
      window.addEventListener("pointerdown", dismissOnInteract, { once: true, capture: true })
    }, 150)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.clearTimeout(armTimer)
      window.removeEventListener("pointerdown", dismissOnInteract, { capture: true })
    }
  }, [highlightedEl])

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current)
      cancelScrollRef.current?.()
    }
  }, [])

  function pointToTarget() {
    const el = findCurrentTarget(activeStage, maxUnlocked, completed)
    if (!el) return

    cancelScrollRef.current?.()
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current)

    cancelScrollRef.current = scrollIntoViewAndWait(el, () => {
      setHighlightedEl(el)
      hideTimerRef.current = window.setTimeout(() => {
        setHighlightedEl(null)
      }, 2800)
    })
  }

  const portalOverlay =
    boxRect && typeof document !== "undefined"
      ? createPortal(
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[9998] overflow-hidden">
            {/* Exact spotlight ring around the target element (clamped strictly inside viewport width) */}
            <div
              style={{
                left: Math.max(2, boxRect.left - 5),
                top: boxRect.top - 5,
                width: Math.min(window.innerWidth - Math.max(2, boxRect.left - 5) - 2, boxRect.width + 10),
                height: boxRect.height + 10,
              }}
              className="fixed rounded-xl border-2 border-primary bg-primary/8 shadow-[0_0_0_4px_rgba(15,118,110,0.22)] transition-all duration-150"
            />
            {/* Crisp pointer pill anchored directly above/below the target */}
            <div
              style={{
                left: Math.min(window.innerWidth - 75, Math.max(75, boxRect.left + boxRect.width / 2)),
                top: boxRect.top > 120 ? boxRect.top - 12 : boxRect.top + boxRect.height + 12,
                transform: boxRect.top > 120 ? "translate(-50%, -100%)" : "translate(-50%, 0%)",
              }}
              className="fixed flex items-center gap-1.5 rounded-full border-2 border-primary bg-background px-3 py-1 text-xs font-bold text-primary shadow-xl"
            >
              <MousePointerClickIcon className="size-4 animate-bounce" />
              <span>Click here!</span>
            </div>
          </div>,
          document.body
        )
      : null

  return (
    <>
      {portalOverlay}
      <div className="flex min-w-0 items-center justify-between gap-2 border-t border-border/60 pt-1.5 sm:pt-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <LockyMascot mood={completed ? "celebrating" : "happy"} className="size-6 shrink-0 sm:size-7" />
          <p className="line-clamp-2 min-w-0 text-[11px] leading-tight text-muted-foreground sm:line-clamp-none sm:truncate sm:text-xs">
            <strong className="text-foreground">{liveHint.title}:</strong> {liveHint.tip}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 shrink-0 gap-1 bg-background px-2 text-[11px] sm:px-2.5 sm:text-xs"
          onClick={pointToTarget}
        >
          <MousePointerClickIcon className="size-3.5 text-primary" />
          <span>{liveHint.actionLabel}</span>
        </Button>
      </div>
    </>
  )
}
