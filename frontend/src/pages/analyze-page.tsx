import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  ChevronDownIcon,
  ChevronUpIcon,
  DatabaseIcon,
  EyeIcon,
  EyeOffIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SquareIcon,
} from "lucide-react"
import { toast } from "sonner"

import { GuardedAction } from "@/components/guarded-action"
import { HowThisWorks } from "@/components/how-this-works"
import { ResultActions } from "@/components/result-actions"
import { SavePrintDialog, type ExportFormat } from "@/components/save-print-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatAnalyzeReport } from "@/lib/analyze-report"
import { errorMessage, errorTitle, isAbortError, postAnalyzeStream, type AnalyzeResult } from "@/lib/api"
import { useBootstrap } from "@/lib/bootstrap"
import { buildStyledReportHtml, downloadTextFile, labeledFilename, printHtml } from "@/lib/export-result"
import { launchConfettiFromElement } from "@/lib/confetti"
import { hashFieldsFromTypes } from "@/lib/hash-fields"
import { passwordLayoutRows } from "@/lib/password"

const PLACEHOLDER_COMPLIANCE = [
  { source: "NIST SP 800-63B-4", rule: "Length and blocklist checks" },
  { source: "OWASP Authentication Cheat Sheet", rule: "Minimum length when used on its own" },
  { source: "OWASP ASVS 5.0", rule: "Minimum and recommended length" },
  { source: "CISA", rule: "Long, random, and unique" },
  { source: "NCSC", rule: "Prefer a long passphrase" },
  { source: "PCI DSS v4.0.1", rule: "12+ chars, letters & numbers" },
  { source: "ISO/IEC 27001:2022", rule: "Control 5.17 strength & blocklist" },
  { source: "SOC 2 (CC6.1 / CC6.2)", rule: "12+ chars, 3+ character classes" },
  { source: "HIPAA Security Rule", rule: "12+ chars, no dates or masks" },
  { source: "UK Cyber Essentials", rule: "12+ chars, rejects common lists" },
  { source: "CIS Controls v8.1", rule: "14+ chars standalone (Control 5.2)" },
  { source: "EU/UK GDPR & NIS2", rule: "12+ chars & 60+ bits entropy" },
  { source: "BSI & ANSSI", rule: "64+ bits entropy & 3+ classes" },
]

const PLACEHOLDER_PILLARS = [
  "Structural & Policy Masks",
  "Keyboard & Spatial Patterns",
  "Word Mutations & Cracking Rules",
  "Calendar, Seasonal & Personal Numbers",
  "Contextual, Service & Default Patterns",
  "Cultural, Personal & Multi-Word Patterns",
  "Mathematical, Numeric & Statistical Checks",
]

function isGuessingTimeSafe(value?: string) {
  if (!value) {
    return false
  }
  const lower = value.toLowerCase()
  return lower.includes("centuries") || lower.includes("years")
}

interface ScoreTier {
  label: string
  taglines: string[]
  variant: "success" | "warning" | "destructive"
}

function scoreTierFor(score: number): ScoreTier {
  if (score >= 95) {
    return {
      label: "Unbothered",
      taglines: [
        "Hackers looked at this, sighed, and went outside to touch grass.",
        "Even a quantum computer just closed its laptop and walked away.",
        "You didn't just lock the door — you built a fortress and hid the map.",
        "Brute-force tools are filing a formal complaint about this one.",
      ],
      variant: "success",
    }
  }
  if (score >= 85) {
    return {
      label: "Certified Tank",
      taglines: [
        "You actually read the security memo. Rare W.",
        "Attackers just checked the math and decided to bother someone else.",
        "Built like a brick wall. Your password manager is proud of you.",
        "A GPU farm looked at this and quietly went back to mining crypto.",
      ],
      variant: "success",
    }
  }
  if (score >= 75) {
    return {
      label: "Pretty Tough",
      taglines: [
        "Your password manager is nodding approvingly right now.",
        "Solid work — only a very caffeinated cracking rig has a shot.",
        "Definitely not the low-hanging fruit attackers are hoping for.",
        "Respectable! A couple extra random characters would make it legendary.",
      ],
      variant: "success",
    }
  }
  if (score >= 60) {
    return {
      label: "So Close",
      taglines: [
        "One sticky note away from greatness — give it a few more random characters.",
        "Like locking your front door… but leaving the bathroom window cracked.",
        "Good instincts, just a little too friendly to rule-based crackers.",
        "Almost there! Stretch it out a bit and drop the predictable bits.",
      ],
      variant: "warning",
    }
  }
  if (score >= 45) {
    return {
      label: "Bold Strategy",
      taglines: [
        "Counting on hackers having a really slow Tuesday, are we?",
        "Could survive a bored cousin, not an actual password cracker.",
        "Strong enough to confuse you, predictable enough to delight Hashcat.",
        "It's giving 'I added an exclamation mark at the end so it's fine.'",
      ],
      variant: "warning",
    }
  }
  if (score >= 30) {
    return {
      label: "Yikes",
      taglines: [
        "A bored teenager with a laptop just thanked you personally.",
        "A dictionary attack just finished before its coffee got warm.",
        "This password is basically a spare key hidden right under the doormat.",
        "Hashcat didn't even break a sweat on this one.",
      ],
      variant: "destructive",
    }
  }
  if (score >= 15) {
    return {
      label: "Paper Shield",
      taglines: [
        "Your toaster's default PIN is quietly judging you right now.",
        "This isn't a password, it's a welcome mat with your Wi-Fi details on it.",
        "A luggage lock and a paperclip put up more of a fight than this.",
        "Please tell me this isn't protecting anything with your bank card on it.",
      ],
      variant: "destructive",
    }
  }
  return {
    label: "Instant Regret",
    taglines: [
      "Hackers didn't even crack it — they just guessed it while yawning.",
      "Cracked before you even finished lifting your finger off Enter.",
      "You didn't just leave the key in the lock — you propped the door open.",
      "Speedrun world record for getting compromised. Replace this immediately.",
    ],
    variant: "destructive",
  }
}

function placeholder(value?: string | number | null, waiting = "-") {
  if (value === 0) {
    return "0"
  }
  if (value === undefined || value === null || value === "") {
    return waiting
  }
  return String(value)
}

function SecretField({
  id,
  label,
  value,
  onChange,
  placeholder: fieldPlaceholder,
  onCheck,
  invalid = false,
  visible: visibleProp,
  onVisibleChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  onCheck?: () => void
  invalid?: boolean
  visible?: boolean
  onVisibleChange?: (visible: boolean) => void
}) {
  const [uncontrolledVisible, setUncontrolledVisible] = useState(false)
  const visible = visibleProp ?? uncontrolledVisible
  function toggleVisible() {
    const next = !visible
    if (onVisibleChange) {
      onVisibleChange(next)
      return
    }
    setUncontrolledVisible(next)
  }
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className={invalid ? "field-invalid" : undefined}>
        {label}
      </Label>
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1">
          <Input
            id={id}
            name={id}
            type="text"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={fieldPlaceholder}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
            aria-invalid={invalid}
            className={`h-11 w-full pr-10 font-mono text-base placeholder:font-sans placeholder:text-sm ${visible ? "" : "password-mask"} ${invalid ? "field-invalid-input" : ""}`}
          />
          <button
            type="button"
            onClick={toggleVisible}
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {visible ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
          </button>
        </div>
        {onCheck ? (
          <Button type="button" variant="outline" size="lg" className="h-11 px-4 text-base" onClick={onCheck} disabled={!value}>
            <SearchIcon />
            Check
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function HashList({
  rows,
  empty,
  placeholders,
}: {
  rows?: { label: string; value: string }[]
  empty?: boolean
  placeholders: { label: string }[]
}) {
  const items = rows?.length ? rows : placeholders.map((item) => ({ label: item.label, value: "" }))
  return (
    <div className="grid gap-2">
      {items.map((row) => (
        <div key={row.label}>
          <p className="text-xs tracking-wide text-muted-foreground uppercase">{row.label}</p>
          <p className={`font-mono text-sm break-all ${empty || !row.value ? "text-muted-foreground" : ""}`}>
            {row.value || "-"}
          </p>
        </div>
      ))}
    </div>
  )
}

export function AnalyzePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { hashTypes, ready } = useBootstrap()
  const hashPlaceholders = hashFieldsFromTypes(hashTypes)
  const locationState = location.state as { password?: string; analysis?: AnalyzeResult } | null
  const prefilledPassword = typeof locationState?.password === "string" ? locationState.password : ""
  const prefilledAnalysis = locationState?.analysis ?? null
  const [password, setPassword] = useState(prefilledPassword)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const [salt, setSalt] = useState("")
  const [pepper, setPepper] = useState("")
  const [showSaltPepperInputs, setShowSaltPepperInputs] = useState(false)
  const [showMetadata, setShowMetadata] = useState(false)
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})
  const [expandedCompliance, setExpandedCompliance] = useState<Record<string, boolean>>({})
  const [guessingOpen, setGuessingOpen] = useState(false)
  const [overviewOpen, setOverviewOpen] = useState(false)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<AnalyzeResult | null>(prefilledAnalysis)
  const [resultTick, setResultTick] = useState(() => (prefilledAnalysis ? 1 : 0))
  const lastTaglineRef = useRef<string>("")
  const passwordBoxRef = useRef<HTMLDivElement | null>(null)
  const pendingConfettiTickRef = useRef<number | null>(null)
  const celebratedTickRef = useRef<number>(0)
  const [error, setError] = useState("")
  const [showInvalid, setShowInvalid] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveMode, setSaveMode] = useState<"txt" | "print">("txt")
  const [exportFormat, setExportFormat] = useState<ExportFormat>("pdf")
  const [label, setLabel] = useState("")
  const [includeReport, setIncludeReport] = useState(true)
  const missingPassword = !password

  const passedCount = result?.compliance?.filter((item) => item.passed).length ?? 0
  const totalChecks = result?.compliance?.length ?? PLACEHOLDER_COMPLIANCE.length
  const hasResult = Boolean(result?.passwordstrength || result?.hashes?.length || result?.counts)
  const empty = !hasResult

  const checkGroups = result?.checkGroups ?? null
  const allPatternChecks = useMemo(
    () => (checkGroups ? checkGroups.flatMap((group) => group.checks.map((check) => ({ ...check, groupTitle: group.title }))) : []),
    [checkGroups]
  )
  const failedPatternChecks = useMemo(() => allPatternChecks.filter((check) => !check.passed), [allPatternChecks])
  const patternPassedCount = allPatternChecks.length - failedPatternChecks.length

  const complianceGroups = useMemo(() => {
    if (!result?.compliance?.length) {
      return null
    }
    const grouped = new Map<string, { source: string; url: string; checks: typeof result.compliance }>()
    for (const item of result.compliance) {
      const existing = grouped.get(item.source)
      if (existing) {
        existing.checks.push(item)
      } else {
        grouped.set(item.source, { source: item.source, url: item.url, checks: [item] })
      }
    }
    return Array.from(grouped.values())
  }, [result?.compliance])
  const failedComplianceChecks = useMemo(
    () => (result?.compliance ? result.compliance.filter((item) => !item.passed) : []),
    [result?.compliance]
  )

  const guessingScenarios = useMemo(() => {
    const ct = result?.crackTimes
    if (!ct) {
      return null
    }
    return [
      { label: "Online, throttled", value: ct.onlineThrottled || "-", passed: isGuessingTimeSafe(ct.onlineThrottled) },
      { label: "Online, unthrottled", value: ct.onlineUnthrottled || "-", passed: isGuessingTimeSafe(ct.onlineUnthrottled) },
      { label: "Offline fast hash", value: ct.offlineFastHash || "-", passed: isGuessingTimeSafe(ct.offlineFastHash) },
      { label: "Offline slow hash", value: ct.offlineSlowHash || "-", passed: isGuessingTimeSafe(ct.offlineSlowHash) },
    ]
  }, [result?.crackTimes])
  const failedGuessingScenarios = useMemo(
    () => (guessingScenarios ? guessingScenarios.filter((item) => !item.passed) : []),
    [guessingScenarios]
  )

  const overviewChecks = useMemo(() => {
    if (!result?.counts) {
      return null
    }
    const c = result.counts
    const entropy = result.entropyBits ?? 0
    const classesPresent = [c.lowercase > 0, c.uppercase > 0, c.numbers > 0, c.symbols > 0].filter(Boolean).length
    return [
      {
        label: "Length",
        value: `${c.length} characters`,
        passed: c.length >= 15,
        detail: c.length >= 15 ? "Meets 15+ character single-factor guidance" : "Below 15 characters",
      },
      {
        label: "Effective entropy",
        value: `${entropy} bits`,
        passed: entropy >= 60,
        detail: entropy >= 60 ? "Strong effective entropy (60+ bits)" : "Below 60 bits effective entropy",
      },
      {
        label: "Unique characters",
        value: `${c.unique} of ${c.length}`,
        passed: c.length > 0 && c.unique > Math.max(2, Math.floor(c.length / 3)),
        detail: c.unique > Math.max(2, Math.floor(c.length / 3)) ? "Good character variety" : "Too many repeated characters",
      },
      {
        label: "Character classes",
        value: `${classesPresent} of 4 types`,
        passed: classesPresent >= 3,
        detail: `Lower ${c.lowercase}, Upper ${c.uppercase}, Num ${c.numbers}, Sym ${c.symbols}`,
      },
    ]
  }, [result?.counts, result?.entropyBits])
  const failedOverviewChecks = useMemo(
    () => (overviewChecks ? overviewChecks.filter((item) => !item.passed) : []),
    [overviewChecks]
  )

  function toggleGroup(groupId: string) {
    setExpandedGroups((current) => ({ ...current, [groupId]: !current[groupId] }))
  }

  function toggleComplianceGroup(source: string) {
    setExpandedCompliance((current) => ({ ...current, [source]: !current[source] }))
  }

  const scoreInfo = useMemo(() => {
    if (!hasResult || !result) {
      return null
    }
    const length = result.counts?.length ?? 0
    const entropy = result.entropyBits ?? 0
    const entropyScore = Math.min(35, Math.round((entropy / 80) * 35))
    const complianceScore = totalChecks > 0 ? Math.round((passedCount / totalChecks) * 25) : 0
    const patternScore = checkGroups ? Math.max(0, 25 - failedPatternChecks.length * 7) : 25
    const guessingPassed = guessingScenarios ? guessingScenarios.filter((s) => s.passed).length : 0
    const guessingScore = guessingScenarios ? Math.round((guessingPassed / guessingScenarios.length) * 15) : 0
    let score = entropyScore + complianceScore + patternScore + guessingScore
    if (length < 6) {
      score = Math.min(score, 15)
    } else if (entropy < 20) {
      score = Math.min(score, 20)
    }
    if (!result.strong) {
      score = Math.min(score, 74)
    }
    score = Math.max(0, Math.min(100, score))
    const tier = scoreTierFor(score)
    const candidates = tier.taglines.filter((line) => line !== lastTaglineRef.current)
    const pool = candidates.length ? candidates : tier.taglines
    const tagline = pool[Math.floor(Math.random() * pool.length)]
    lastTaglineRef.current = tagline
    return {
      score,
      label: tier.label,
      tagline,
      variant: tier.variant,
    }
  }, [hasResult, result, resultTick, totalChecks, passedCount, checkGroups, failedPatternChecks.length, guessingScenarios])

  useEffect(() => {
    if (!scoreInfo || scoreInfo.score < 85 || resultTick <= 0 || celebratedTickRef.current === resultTick) {
      return
    }
    pendingConfettiTickRef.current = resultTick

    const target = passwordBoxRef.current
    if (!target) {
      return
    }

    const fireIfPending = () => {
      if (pendingConfettiTickRef.current === resultTick && celebratedTickRef.current !== resultTick) {
        celebratedTickRef.current = resultTick
        pendingConfettiTickRef.current = null
        launchConfettiFromElement(target)
      }
    }

    const rect = target.getBoundingClientRect()
    const inViewNow = rect.top >= 0 && rect.bottom <= window.innerHeight
    if (inViewNow) {
      fireIfPending()
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          fireIfPending()
          observer.disconnect()
        }
      },
      { threshold: 0.5 }
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [scoreInfo, resultTick])

  const summary = useMemo(() => {
    if (!result?.passwordstrength) {
      return running
        ? "The analysis is still in progress. Results will appear here when it finishes."
        : "Enter a password and click Analyse password to check patterns, compliance, and guessing time."
    }
    return result.strong
      ? "This password looks strong against the current published guidance and local pattern checks."
      : "This password does not meet the current published guidance or contains predictable patterns."
  }, [result, running])

  const [errorHeading, setErrorHeading] = useState("Could not analyse")

  function showError(message: string, title = "Could not analyse") {
    setError(message)
    setErrorHeading(title)
    if (message) {
      toast.error(title, { description: message, duration: 6000 })
    }
  }

  function markAnalyzeInvalid() {
    setShowInvalid(true)
    showError("Enter a password to analyse.")
  }

  async function analyze() {
    if (!password) {
      markAnalyzeInvalid()
      return
    }
    setRunning(true)
    setShowInvalid(false)
    setError("")
    setResult(null)
    const formData = new FormData()
    formData.append("password", password)
    formData.append("salt", salt)
    formData.append("pepper", pepper)
    const controller = new AbortController()
    abortRef.current = controller
    const collected: AnalyzeResult = {}
    try {
      let failed = false
      await postAnalyzeStream(
        formData,
        (payload) => {
          if (payload.error || payload.event === "error") {
            failed = true
            setResult(null)
            showError(errorMessage(payload.error, payload.message), errorTitle(payload.error))
            return
          }
          Object.assign(collected, payload)
        },
        controller.signal
      )
      if (!failed && !controller.signal.aborted) {
        setResult(collected)
        setResultTick((current) => current + 1)
      }
    } catch (caught) {
      if (!isAbortError(caught)) {
        showError("The password could not be analysed. Please try again.")
      }
    } finally {
      abortRef.current = null
      setRunning(false)
    }
  }

  function stopAnalyze() {
    abortRef.current?.abort()
    abortRef.current = null
    setRunning(false)
    toast.info("Analysis stopped.")
  }

  function goToCheck() {
    if (!password) {
      return
    }
    navigate("/check", { state: { password } })
  }

  function goToGenerate() {
    navigate("/generate", { state: { generateStrong: true } })
  }

  async function copyPassword() {
    if (!password) return
    await navigator.clipboard.writeText(password)
    toast.success("Password copied")
  }

  function exportPassword() {
    if (!hasResult || !password || !result) return
    const site = label.trim() || "StablePass"
    if (saveMode === "print" || exportFormat === "pdf") {
      printHtml(
        buildStyledReportHtml({
          reportKind: "Password Analysis",
          label: site,
          password,
          strength: result.passwordstrength,
          leakStatus: "not_checked",
          analysis: result,
          salt,
          pepper,
          includeFullReport: includeReport,
        })
      )
    } else {
      const report = includeReport ? `\r\n\r\n${formatAnalyzeReport(result, password, salt, pepper)}` : ""
      const contents = `Label: ${site}\r\nPassword: ${password}\r\nPassword Strength: ${result.passwordstrength || "-"}${report}`
      downloadTextFile(labeledFilename(site, "AnalysedPassword"), contents)
    }
    setSaveOpen(false)
    setLabel("")
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      <section className="animate-rise grid gap-3">
        <p className="text-sm font-medium text-primary">Password analyser</p>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
          See how your password stands up to attackers.
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Check your password against local common/RockYou patterns, keyboard walks, personal categories, guessing time,
          and OWASP, NIST, CISA, and NCSC guidance. Technical hashes and encodings are tucked under Technical metadata
          below. Leak lookups stay on Check.
        </p>
      </section>

      <HowThisWorks
        steps={[
          "Enter a password to analyse (optional salt and pepper available for hash metadata).",
          "Review clear Pass/Fail pattern checks, compliance, and estimated guessing time.",
          "Expand Technical metadata if you want to inspect hashes, storage algorithms, or encodings.",
        ]}
        note="The password is analysed locally for this request and is not stored."
      />

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <CardTitle>Analyse a password</CardTitle>
          <CardDescription>The password is analysed locally for this request and is not stored. Rainbow-table checks stay on the Check page.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="analyze-secret" className={showInvalid && missingPassword ? "field-invalid" : undefined}>
              Password
            </Label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div ref={passwordBoxRef} className="relative min-w-0 flex-1">
                <Input
                  id="analyze-secret"
                  name="analyze-secret"
                  type="text"
                  value={password}
                  onChange={(event) => {
                    const value = event.target.value
                    setPassword(value)
                    if (value) {
                      setShowInvalid(false)
                      if (error === "Enter a password to analyse.") {
                        setError("")
                      }
                    }
                  }}
                  placeholder="Enter the password to analyse"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  aria-invalid={showInvalid && missingPassword}
                  className={`h-11 w-full pr-10 font-mono text-base placeholder:font-sans placeholder:text-sm ${passwordVisible ? "" : "password-mask"} ${showInvalid && missingPassword ? "field-invalid-input" : ""}`}
                />
                <button
                  type="button"
                  onClick={() => setPasswordVisible((current) => !current)}
                  aria-label={passwordVisible ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {passwordVisible ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
                </button>
              </div>
              <div className="flex flex-wrap shrink-0 gap-2">
                <GuardedAction blocked={!running && (!ready || missingPassword)} onBlocked={markAnalyzeInvalid}>
                  <Button
                    type="button"
                    size="lg"
                    className="h-11 w-full px-5 text-base sm:w-auto disabled:pointer-events-none disabled:cursor-not-allowed"
                    onClick={analyze}
                    disabled={running || !ready || missingPassword}
                  >
                    <ShieldCheckIcon />
                    {running ? "Analysing…" : "Analyse password"}
                  </Button>
                </GuardedAction>
                {running ? (
                  <Button type="button" variant="outline" size="lg" className="h-11 px-4 text-base" onClick={stopAnalyze}>
                    <SquareIcon />
                    Stop
                  </Button>
                ) : null}
                <Button type="button" variant="outline" size="lg" className="h-11 px-4 text-base" onClick={goToCheck} disabled={!password || running}>
                  <SearchIcon />
                  Check
                </Button>
              </div>
            </div>
          </div>

          <div className="grid gap-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-fit px-2 text-muted-foreground hover:text-foreground"
              onClick={() => setShowSaltPepperInputs((current) => !current)}
            >
              {showSaltPepperInputs ? <ChevronUpIcon className="size-4" /> : <ChevronDownIcon className="size-4" />}
              {showSaltPepperInputs ? "Hide optional salt & pepper" : "Add optional salt & pepper (for hash metadata)"}
            </Button>
            {showSaltPepperInputs ? (
              <div className="grid gap-4 rounded-xl border bg-muted/30 p-4">
                <SecretField id="analyze-salt" label="Salt (optional)" value={salt} onChange={setSalt} placeholder="Unique salt stored with the hash" />
                <SecretField id="analyze-pepper" label="Pepper (optional)" value={pepper} onChange={setPepper} placeholder="Application secret stored separately" />
                <p className="text-xs text-muted-foreground">
                  A salt is unique per password and can sit next to the hash. A pepper is a shared secret kept away from the password database.
                </p>
              </div>
            ) : null}
          </div>

          {error ? (
            <Alert variant="destructive">
              <ShieldAlertIcon />
              <AlertTitle>{errorHeading}</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          <Alert variant={empty ? "default" : scoreInfo?.variant ?? (result?.strong ? "success" : "destructive")}>
            {!empty ? (result?.strong ? <ShieldCheckIcon /> : <ShieldAlertIcon />) : null}
            <AlertTitle className="flex flex-wrap items-center justify-between gap-2">
              <span>{result?.passwordstrength || (running ? "Pending check" : "Ready to analyse")}</span>
              {scoreInfo ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-current/25 bg-background/60 px-2.5 py-0.5 text-xs font-semibold tabular-nums">
                  <span>{scoreInfo.score} / 100</span>
                  <span className="opacity-70">·</span>
                  <span>{scoreInfo.label}</span>
                </span>
              ) : null}
            </AlertTitle>
            <AlertDescription>
              <div className="grid gap-1.5">
                {scoreInfo ? (
                  <p className="font-medium italic">“{scoreInfo.tagline}”</p>
                ) : null}
                <p>{summary}</p>
              </div>
            </AlertDescription>
            {result && !result.strong ? (
              <div className="mt-3 group-has-[>svg]/alert:col-start-2">
                <Button type="button" onClick={goToGenerate}>
                  <SparklesIcon />
                  Generate a new strong password
                </Button>
              </div>
            ) : null}
          </Alert>

          <ResultActions
            disabled={!hasResult || !password || running}
            onCopy={copyPassword}
            onSave={() => {
              setSaveMode("txt")
              setSaveOpen(true)
            }}
            onPrint={() => {
              setSaveMode("print")
              setSaveOpen(true)
            }}
          />

          {/* Pattern & weakness checks */}
          <div className="grid gap-4 border-t pt-6">
            <div>
              <h2 className="text-base font-semibold">Pattern &amp; weakness checks</h2>
              <p className="text-sm text-muted-foreground">
                {checkGroups
                  ? `${patternPassedCount} of ${allPatternChecks.length} checks passed across ${checkGroups.length} categories (masks, spatial walks, mutations, calendar, context, cultural, and statistical).`
                  : "7 categories of Pass/Fail pattern checks appear here after analysis."}
              </p>
            </div>
            <div className="grid gap-4">
            {checkGroups ? (
              <>
                {failedPatternChecks.length > 0 ? (
                  <div className="grid gap-2">
                    <p className="text-xs font-medium tracking-wide text-destructive uppercase">
                      Detected weaknesses ({failedPatternChecks.length})
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {failedPatternChecks.map((item) => (
                        <div
                          key={`${item.groupTitle}-${item.id}`}
                          className="flex items-start justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{item.label}</p>
                            <p className="text-xs text-muted-foreground break-words">{item.detail}</p>
                          </div>
                          <PassFailBadge passed={false} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <Alert variant="success">
                    <ShieldCheckIcon />
                    <AlertTitle>All {allPatternChecks.length} local pattern checks passed</AlertTitle>
                    <AlertDescription>
                      No structural masks, keyboard walks, cracking-rule mutations, seasonal clichés, personal categories, or statistical weaknesses were detected.
                    </AlertDescription>
                  </Alert>
                )}

                <div className="grid gap-2">
                  {checkGroups.map((group) => {
                    const failedInGroup = group.checks.filter((c) => !c.passed).length
                    const isOpen = Boolean(expandedGroups[group.id])
                    return (
                      <div key={group.id} className="rounded-xl border">
                        <button
                          type="button"
                          onClick={() => toggleGroup(group.id)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{group.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {group.checks.length - failedInGroup} of {group.checks.length} passed
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {failedInGroup === 0 ? (
                              <PassFailBadge passed />
                            ) : (
                              <Badge variant="destructive" className="shrink-0">
                                {failedInGroup} FAIL
                              </Badge>
                            )}
                            {isOpen ? (
                              <ChevronUpIcon className="size-4 text-muted-foreground" />
                            ) : (
                              <ChevronDownIcon className="size-4 text-muted-foreground" />
                            )}
                          </div>
                        </button>
                        {isOpen ? (
                          <div className="grid gap-2 border-t p-3 sm:grid-cols-2">
                            {group.checks.map((check) => (
                              <div
                                key={check.id}
                                className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${
                                  check.passed
                                    ? "border-emerald-600/25 bg-emerald-500/5"
                                    : "border-destructive/40 bg-destructive/5"
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-medium">{check.label}</p>
                                  <p className="text-xs text-muted-foreground break-words">{check.detail}</p>
                                </div>
                                <PassFailBadge passed={check.passed} />
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {PLACEHOLDER_PILLARS.map((pillar) => (
                  <div key={pillar} className="flex items-center justify-between gap-3 rounded-xl border p-3">
                    <span className="text-sm text-muted-foreground">{pillar}</span>
                    <Badge variant="secondary">-</Badge>
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>

          {/* Compliance */}
          <div className="grid gap-4 border-t pt-6">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">Compliance</h2>
                <p className="text-sm text-muted-foreground">
                  {hasResult
                    ? `${passedCount} of ${totalChecks} checks passed across all 12 industry standards (NIST, OWASP, CISA, NCSC, PCI DSS, ISO 27001, SOC 2, HIPAA, Cyber Essentials, CIS, GDPR/NIS2, and BSI/ANSSI).`
                    : "Pass/Fail checks across 12 industry standards appear here after analysis."}
                </p>
              </div>
              <Link
                to="/compliance"
                className="text-xs font-medium text-primary underline-offset-4 hover:underline"
              >
                Compare all 12 standards →
              </Link>
            </div>
            <div className="grid gap-4">
            {complianceGroups ? (
              <>
                {failedComplianceChecks.length > 0 ? (
                  <div className="grid gap-2">
                    <p className="text-xs font-medium tracking-wide text-destructive uppercase">
                      Failed guidance checks ({failedComplianceChecks.length})
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {failedComplianceChecks.map((item) => (
                        <div
                          key={`failed-${item.source}-${item.rule}`}
                          className="flex items-start justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-muted-foreground">{item.source}</p>
                            <p className="text-sm font-medium">{item.rule}</p>
                            <p className="text-xs text-muted-foreground break-words">{item.detail}</p>
                          </div>
                          <PassFailBadge passed={false} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <Alert variant="success">
                    <ShieldCheckIcon />
                    <AlertTitle>All {totalChecks} compliance checks passed</AlertTitle>
                    <AlertDescription>
                      This password meets all 12 checked industry standards, including NIST, OWASP, CISA, NCSC, PCI DSS,
                      ISO 27001, SOC 2, HIPAA, Cyber Essentials, CIS, GDPR/NIS2, and BSI/ANSSI.
                    </AlertDescription>
                  </Alert>
                )}

                <div className="grid gap-2">
                  {complianceGroups.map((group) => {
                    const failedInGroup = group.checks.filter((c) => !c.passed).length
                    const isOpen = Boolean(expandedCompliance[group.source])
                    return (
                      <div key={group.source} className="rounded-xl border">
                        <button
                          type="button"
                          onClick={() => toggleComplianceGroup(group.source)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{group.source}</p>
                            <p className="text-xs text-muted-foreground">
                              {group.checks.length - failedInGroup} of {group.checks.length} passed
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {failedInGroup === 0 ? (
                              <PassFailBadge passed />
                            ) : (
                              <Badge variant="destructive" className="shrink-0">
                                {failedInGroup} FAIL
                              </Badge>
                            )}
                            {isOpen ? (
                              <ChevronUpIcon className="size-4 text-muted-foreground" />
                            ) : (
                              <ChevronDownIcon className="size-4 text-muted-foreground" />
                            )}
                          </div>
                        </button>
                        {isOpen ? (
                          <div className="grid gap-2 border-t p-3">
                            {group.checks.map((item) => (
                              <div
                                key={`${item.source}-${item.rule}`}
                                className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${
                                  item.passed
                                    ? "border-emerald-600/25 bg-emerald-500/5"
                                    : "border-destructive/40 bg-destructive/5"
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-medium">{item.rule}</p>
                                  <p className="text-xs text-muted-foreground break-words">{item.detail}</p>
                                  {item.url ? (
                                    <a
                                      className="mt-1 inline-block text-xs text-primary underline-offset-4 hover:underline"
                                      href={item.url}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      Read {item.source} source
                                    </a>
                                  ) : null}
                                </div>
                                <PassFailBadge passed={item.passed} />
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {PLACEHOLDER_COMPLIANCE.map((item) => (
                  <div key={item.source} className="flex items-center justify-between gap-3 rounded-xl border p-3">
                    <span className="text-sm text-muted-foreground">{item.source}</span>
                    <Badge variant="secondary">-</Badge>
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>

          {/* Guessing time */}
          <div className="grid gap-4 border-t pt-6">
            <div>
              <h2 className="text-base font-semibold">Guessing time</h2>
              <p className="text-sm text-muted-foreground">
                {result?.crackTimes?.note || "Illustrative times for online and offline guessing appear here."}
              </p>
            </div>
            <div className="grid gap-4">
            {guessingScenarios ? (
              <>
                {failedGuessingScenarios.length > 0 ? (
                  <div className="grid gap-2">
                    <p className="text-xs font-medium tracking-wide text-destructive uppercase">
                      Vulnerable attack scenarios ({failedGuessingScenarios.length})
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {failedGuessingScenarios.map((item) => (
                        <div
                          key={`failed-guess-${item.label}`}
                          className="flex items-start justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{item.label}</p>
                            <p className="text-xs text-muted-foreground">{item.value}</p>
                          </div>
                          <PassFailBadge passed={false} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <Alert variant="success">
                    <ShieldCheckIcon />
                    <AlertTitle>Resilient across all 4 guessing scenarios</AlertTitle>
                    <AlertDescription>
                      Estimated guessing time is years or centuries across online and offline attack models.
                    </AlertDescription>
                  </Alert>
                )}

                <div className="rounded-xl border">
                  <button
                    type="button"
                    onClick={() => setGuessingOpen((current) => !current)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">All guessing scenarios</p>
                      <p className="text-xs text-muted-foreground">
                        {guessingScenarios.length - failedGuessingScenarios.length} of {guessingScenarios.length} passed
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {failedGuessingScenarios.length === 0 ? (
                        <PassFailBadge passed />
                      ) : (
                        <Badge variant="destructive" className="shrink-0">
                          {failedGuessingScenarios.length} FAIL
                        </Badge>
                      )}
                      {guessingOpen ? (
                        <ChevronUpIcon className="size-4 text-muted-foreground" />
                      ) : (
                        <ChevronDownIcon className="size-4 text-muted-foreground" />
                      )}
                    </div>
                  </button>
                  {guessingOpen ? (
                    <div className="grid gap-2 border-t p-3 sm:grid-cols-2">
                      {guessingScenarios.map((item) => (
                        <div
                          key={item.label}
                          className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${
                            item.passed
                              ? "border-emerald-600/25 bg-emerald-500/5"
                              : "border-destructive/40 bg-destructive/5"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium">{item.label}</p>
                            <p className="text-xs text-muted-foreground">{item.value}</p>
                          </div>
                          <PassFailBadge passed={item.passed} />
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {["Online, throttled", "Online, unthrottled", "Offline fast hash", "Offline slow hash"].map((label) => (
                  <div key={label} className="flex items-center justify-between gap-3 rounded-xl border p-3">
                    <span className="text-sm text-muted-foreground">{label}</span>
                    <Badge variant="secondary">-</Badge>
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>

          {/* Overview */}
          <div className="grid gap-4 border-t pt-6">
            <div>
              <h2 className="text-base font-semibold">Overview</h2>
              <p className="text-sm text-muted-foreground">
                {hasResult && result?.counts
                  ? `Effective entropy is ${result.entropyBits} bits across ${result.counts.unique} unique characters (length ${result.counts.length}).`
                  : "Length, entropy, character variety, and counts appear here after analysis."}
              </p>
            </div>
            <div className="grid gap-4">
            {overviewChecks && result?.counts ? (
              <>
                {failedOverviewChecks.length > 0 ? (
                  <div className="grid gap-2">
                    <p className="text-xs font-medium tracking-wide text-destructive uppercase">
                      Metrics needing attention ({failedOverviewChecks.length})
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {failedOverviewChecks.map((item) => (
                        <div
                          key={`failed-overview-${item.label}`}
                          className="flex items-start justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium">
                              {item.label}: {item.value}
                            </p>
                            <p className="text-xs text-muted-foreground">{item.detail}</p>
                          </div>
                          <PassFailBadge passed={false} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <Alert variant="success">
                    <ShieldCheckIcon />
                    <AlertTitle>All 4 overview metrics passed</AlertTitle>
                    <AlertDescription>
                      Length ({result.counts.length}), effective entropy ({result.entropyBits} bits), unique characters ({result.counts.unique}), and character mix all look solid.
                    </AlertDescription>
                  </Alert>
                )}

                <div className="rounded-xl border">
                  <button
                    type="button"
                    onClick={() => setOverviewOpen((current) => !current)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">Detailed metrics &amp; character counts</p>
                      <p className="text-xs text-muted-foreground">
                        {overviewChecks.length - failedOverviewChecks.length} of {overviewChecks.length} checks passed
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {failedOverviewChecks.length === 0 ? (
                        <PassFailBadge passed />
                      ) : (
                        <Badge variant="destructive" className="shrink-0">
                          {failedOverviewChecks.length} FAIL
                        </Badge>
                      )}
                      {overviewOpen ? (
                        <ChevronUpIcon className="size-4 text-muted-foreground" />
                      ) : (
                        <ChevronDownIcon className="size-4 text-muted-foreground" />
                      )}
                    </div>
                  </button>
                  {overviewOpen ? (
                    <div className="grid gap-4 border-t p-3">
                      <div className="grid gap-2 sm:grid-cols-2">
                        {overviewChecks.map((item) => (
                          <div
                            key={item.label}
                            className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${
                              item.passed
                                ? "border-emerald-600/25 bg-emerald-500/5"
                                : "border-destructive/40 bg-destructive/5"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium">
                                {item.label}: {item.value}
                              </p>
                              <p className="text-xs text-muted-foreground">{item.detail}</p>
                            </div>
                            <PassFailBadge passed={item.passed} />
                          </div>
                        ))}
                      </div>
                      <div className="grid gap-3 rounded-xl bg-muted/30 p-3 sm:grid-cols-3">
                        <Stat label="Charset size" value={placeholder(result.charsetSize)} />
                        <Stat label="Lowercase" value={placeholder(result.counts.lowercase)} />
                        <Stat label="Uppercase" value={placeholder(result.counts.uppercase)} />
                        <Stat label="Numbers" value={placeholder(result.counts.numbers)} />
                        <Stat label="Symbols" value={placeholder(result.counts.symbols)} />
                        <Stat label="Spaces / Unicode" value={`${result.counts.spaces} / ${result.counts.unicode}`} />
                      </div>
                    </div>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {["Length", "Effective entropy", "Unique characters", "Character classes"].map((label) => (
                  <div key={label} className="flex items-center justify-between gap-3 rounded-xl border p-3">
                    <span className="text-sm text-muted-foreground">{label}</span>
                    <Badge variant="secondary">-</Badge>
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>

          {/* Recommendations */}
          <div className="grid gap-4 border-t pt-6">
            <div>
              <h2 className="text-base font-semibold">Recommendations</h2>
              {empty ? <p className="text-sm text-muted-foreground">Advice for this password will be listed here.</p> : null}
            </div>
            <div>
            {result?.recommendations?.length ? (
              <ul className="grid list-disc gap-2 pl-5 text-sm">
                {result.recommendations.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">-</p>
            )}
            </div>
          </div>

          {/* Technical metadata */}
          <div className="grid gap-4 border-t pt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="grid gap-1">
                <div className="flex items-center gap-2">
                  <DatabaseIcon className="size-4 text-primary" />
                  <h2 className="text-base font-semibold">Technical metadata</h2>
                </div>
                <p className="text-sm text-muted-foreground">
                  Fast hashes, salt &amp; pepper variants, slow storage hashes (PBKDF2, scrypt, Argon2id, bcrypt), encodings, and character layout.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowMetadata((current) => !current)}
                className="shrink-0"
              >
                {showMetadata ? <ChevronUpIcon className="size-4" /> : <ChevronDownIcon className="size-4" />}
                {showMetadata ? "Hide metadata" : "Show metadata"}
              </Button>
            </div>
            {showMetadata ? (
              <div className="grid gap-4">
              <div className="grid gap-2 rounded-xl border p-4">
                <p className="text-sm font-medium">Hashes</p>
                <p className="text-xs text-muted-foreground">
                  Fast hashes of the password alone. These are useful for identification, not for storing passwords.
                </p>
                <HashList rows={result?.hashes} empty={!result?.hashes?.length} placeholders={hashPlaceholders} />
              </div>

              <div className="grid gap-3 rounded-xl border p-4">
                <div>
                  <p className="text-sm font-medium">Salt and pepper hashes</p>
                  <p className="text-xs text-muted-foreground">
                    {salt || pepper
                      ? "These show how the same password changes once a salt or pepper is added."
                      : "Add an optional salt or pepper above to see salted/peppered hash variants."}
                  </p>
                </div>
                {result?.saltPepperHashes?.length ? (
                  result.saltPepperHashes.map((item) => (
                    <div key={item.label} className="grid gap-2 rounded-xl border bg-muted/20 p-3">
                      <p className="text-sm font-medium">{item.label}</p>
                      <p className="text-xs tracking-wide text-muted-foreground uppercase">SHA-256</p>
                      <p className="font-mono text-sm break-all">{item.sha256}</p>
                      <p className="text-xs tracking-wide text-muted-foreground uppercase">SHA-512</p>
                      <p className="font-mono text-sm break-all">{item.sha512}</p>
                      {item.hmacSha256 ? (
                        <>
                          <p className="text-xs tracking-wide text-muted-foreground uppercase">HMAC-SHA256</p>
                          <p className="font-mono text-sm break-all">{item.hmacSha256}</p>
                        </>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">-</p>
                )}
              </div>

              <div className="grid gap-3 rounded-xl border p-4">
                <div>
                  <p className="text-sm font-medium">Password storage hashes</p>
                  <p className="text-xs text-muted-foreground">
                    {result?.storageHashes
                      ? `${result.storageHashes.saltWasGeneratedForDemo ? "No salt was entered, so these storage examples use a demo salt." : "These storage examples use the salt you entered."}${result.storageHashes.pepperApplied ? " The pepper was mixed in before hashing." : ""}`
                      : "Slow storage hashes such as PBKDF2, scrypt, Argon2id, and bcrypt appear here."}
                  </p>
                </div>
                <StorageRow
                  label={result?.storageHashes?.pbkdf2 ? `${result.storageHashes.pbkdf2.algorithm} · ${result.storageHashes.pbkdf2.iterations} iterations` : "PBKDF2-HMAC-SHA256"}
                  value={result?.storageHashes?.pbkdf2?.hash}
                />
                <StorageRow
                  label={result?.storageHashes?.scrypt ? `${result.storageHashes.scrypt.algorithm} · n=${result.storageHashes.scrypt.n}` : "scrypt"}
                  value={result?.storageHashes?.scrypt?.hash}
                  note={result?.storageHashes?.scrypt?.note}
                />
                <StorageRow label={result?.storageHashes?.argon2id?.algorithm || "Argon2id"} value={result?.storageHashes?.argon2id?.hash} note={result?.storageHashes?.argon2id?.note} />
                <StorageRow label={result?.storageHashes?.bcrypt?.algorithm || "bcrypt"} value={result?.storageHashes?.bcrypt?.hash} note={result?.storageHashes?.bcrypt?.note} />
              </div>

              <div className="grid gap-3 rounded-xl border p-4">
                <p className="text-sm font-medium">Encodings and layout</p>
                <Stat label="UTF-8 bytes" value={placeholder(result?.counts?.bytesUtf8)} muted={empty} />
                <Stat label="UTF-8 hex" value={placeholder(result?.encodings?.utf8Hex)} mono muted={!result?.encodings} />
                <Stat label="Base64" value={placeholder(result?.encodings?.base64)} mono muted={!result?.encodings} />
                <div>
                  <p className="mb-2 text-sm font-medium">Password layout</p>
                  {result?.layout?.length ? (
                    <ol className="grid list-none gap-1 p-0 text-sm">
                      {passwordLayoutRows(result.layout, password).map((row, index) => (
                        <li key={`${row.character}-${row.type}-${index}`}>
                          {row.character ? (
                            <span className={`font-bold ${passwordVisible ? "" : "password-mask"}`}>{row.character}</span>
                          ) : null}
                          {row.character ? " " : null}
                          {row.type}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-muted-foreground">-</p>
                  )}
                </div>
              </div>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <SavePrintDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        mode={saveMode}
        format={exportFormat}
        onFormatChange={setExportFormat}
        label={label}
        onLabelChange={setLabel}
        includeReport={includeReport}
        onIncludeReportChange={setIncludeReport}
        onContinue={exportPassword}
        idPrefix="analyze"
        titleNoun="analysis"
      />
    </div>
  )
}

function Stat({ label, value, mono = false, muted = false }: { label: string; value: string; mono?: boolean; muted?: boolean }) {
  return (
    <div>
      <p className="text-xs tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className={`text-sm break-all ${mono ? "font-mono" : ""} ${muted ? "text-muted-foreground" : ""}`}>{value}</p>
    </div>
  )
}

function PassFailBadge({ passed }: { passed: boolean }) {
  return (
    <Badge
      variant={passed ? "outline" : "destructive"}
      className={
        passed
          ? "shrink-0 border-emerald-600/40 bg-emerald-500/15 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-200"
          : "shrink-0"
      }
    >
      {passed ? "PASS" : "FAIL"}
    </Badge>
  )
}

function StorageRow({ label, value, note }: { label: string; value?: string; note?: string }) {
  return (
    <div>
      <p className="text-xs tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className={`font-mono text-sm break-all ${value ? "" : "text-muted-foreground"}`}>{value || "-"}</p>
      {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
    </div>
  )
}
