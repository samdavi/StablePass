import { useEffect, useRef, useState } from "react"
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import {
  ChevronDownIcon,
  ChevronUpIcon,
  ClipboardPasteIcon,
  ClockIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  FileCode2Icon,
  Link2Icon,
  Loader2Icon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SquareIcon,
} from "lucide-react"
import { toast } from "sonner"

import { ComplianceBodyLogo, ComplianceRegionIcon } from "@/components/compliance-logos"
import { GuardedAction } from "@/components/guarded-action"
import { HowThisWorks } from "@/components/how-this-works"
import { LookupSettings } from "@/components/lookup-settings"
import { NumberStepper } from "@/components/number-stepper"
import { formatPasswordReport } from "@/components/password-report"
import { ResultActions } from "@/components/result-actions"
import { SavePrintDialog, type ExportFormat } from "@/components/save-print-dialog"
import { StatusPane, type StatusLine } from "@/components/status-pane"
import { markTriedPasswordsStopped, TriedPasswords, type TriedPassword } from "@/components/tried-passwords"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Slider } from "@/components/ui/slider"
import {
  appendLookupSettings,
  errorMessage,
  errorTitle,
  isAbortError,
  postLookupStream,
  type HashScope,
  type LookupMode,
  type StreamEvent,
} from "@/lib/api"
import { useBootstrap } from "@/lib/bootstrap"
import { formatAnalyzeReport } from "@/lib/analyze-report"
import { buildStyledReportHtml, downloadTextFile, labeledFilename, printHtml } from "@/lib/export-result"
import {
  buildShareableGenerateUrl,
  parseGenerateConfigFromParams,
  parseGenerateConfigFromYaml,
  serializeGenerateConfigToYaml,
  type ComplianceTargetId,
  type GenerateConfig,
  type PartialGenerateConfig,
  type PasswordMode,
  type PresetId,
  type WordSeparator,
} from "@/lib/generate-config"
import { useLookupSession } from "@/lib/lookup-session"
import { readStoredLookupSites, storeLookupSites } from "@/lib/lookup-sites"
import { formatLookupSourceList, publicLookupSourceNames } from "@/lib/lookup-sources"
import {
  passwordStrength,
  passwordStrengthReasons,
  previewPasswordFromSettings,
  recommendedSettingsSource,
  strengthTone,
  type CharacterPreference,
  type GenerateSettings,
} from "@/lib/password"

const characterOptions: { id: CharacterPreference; label: string; example: string }[] = [
  { id: "Lowercase", label: "Lowercase", example: "abc" },
  { id: "Uppercase", label: "Uppercase", example: "ABC" },
  { id: "Symbols", label: "Symbols", example: "!@#" },
  { id: "Numbers", label: "Numbers", example: "123" },
]

const PASSWORD_MODES: { id: PasswordMode; title: string; subtitle: string; example: string }[] = [
  {
    id: "random",
    title: "Super Secure",
    subtitle: "Completely random characters, no dictionary words, filtered to ace Analyse.",
    example: "Q&+6yeF_8:3@JEEU",
  },
  {
    id: "memorable",
    title: "Memorable",
    subtitle: "Unrelated random words joined by dashes or symbols (easy to remember).",
    example: "Velvet-48-Quartz-ember-canyon",
  },
  {
    id: "pronounceable",
    title: "Pronounceable",
    subtitle: "Random spoken syllables with no dictionary words (easy to type).",
    example: "Bequm-nopim-25-jereb-Sisu",
  },
]

const SEPARATOR_OPTIONS: { id: WordSeparator; label: string }[] = [
  { id: "-", label: "Dash (-)" },
  { id: ".", label: "Dot (.)" },
  { id: "_", label: "Underscore (_)" },
  { id: "/", label: "Slash (/)" },
  { id: " ", label: "Space" },
  { id: "random", label: "Random symbol" },
]

const ALL_COMPLIANCE_TARGETS: ComplianceTargetId[] = [
  "nist",
  "owasp",
  "cisa",
  "ncsc",
  "pcidss",
  "iso27001",
  "soc2",
  "hipaa",
  "cyberessentials",
  "cis",
  "gdpr_nis2",
  "bsi_anssi",
  "patterns",
  "guessing",
  "overview",
]

const COMPLIANCE_TARGETS: { id: ComplianceTargetId; label: string; detail: string; minLength?: number }[] = [
  { id: "nist", label: "NIST SP 800-63B-4", detail: "15+ chars single-factor, no common/compromised patterns", minLength: 15 },
  { id: "owasp", label: "OWASP Auth & ASVS 5.0", detail: "15+ chars recommended length", minLength: 15 },
  { id: "cisa", label: "CISA", detail: "16+ chars, random, unique, no walks or masks", minLength: 16 },
  { id: "ncsc", label: "UK NCSC", detail: "16+ chars or multi-word passphrase", minLength: 16 },
  { id: "pcidss", label: "PCI DSS v4.0.1", detail: "12+ chars with both letters and numbers (Req. 8.3.6)", minLength: 12 },
  { id: "iso27001", label: "ISO/IEC 27001:2022", detail: "12+ chars, no dictionary, default, walk, or mask patterns", minLength: 12 },
  { id: "soc2", label: "SOC 2 (CC6.1 / CC6.2)", detail: "12+ chars with 3+ character types and no breach patterns", minLength: 12 },
  { id: "hipaa", label: "HIPAA Security Rule", detail: "12+ chars, no dates, seasonal rotations, or common words", minLength: 12 },
  { id: "cyberessentials", label: "UK Cyber Essentials", detail: "12+ chars, blocks common lists, walks & sequences", minLength: 12 },
  { id: "cis", label: "CIS Controls v8.1", detail: "14+ chars standalone, unique, no walks or masks", minLength: 14 },
  { id: "gdpr_nis2", label: "EU/UK GDPR & NIS2", detail: "12+ chars with 60+ bits effective entropy & no masks", minLength: 12 },
  { id: "bsi_anssi", label: "BSI & ANSSI", detail: "12+ chars with 64+ bits entropy & 3+ classes (or 16+ passphrase)", minLength: 12 },
  { id: "patterns", label: "Pattern & weakness checks", detail: "Pass all 7 local pattern pillars (48 checks: masks, walks, mutations, stats)" },
  { id: "guessing", label: "Guessing time resilience", detail: "Years or centuries across online & offline attack models", minLength: 15 },
  { id: "overview", label: "Overview strength metrics", detail: "15+ chars, 60+ bits effective entropy, 3+ character classes", minLength: 15 },
]

const PASSPHRASE_WORD_POOL = 859
const PRONOUNCEABLE_BITS_PER_CHUNK = 15.5

function formatCrackDuration(guesses: number, ratePerSec: number): string {
  const seconds = guesses / ratePerSec / 2
  if (!Number.isFinite(seconds)) return "centuries"
  if (seconds < 1) return "instantly"
  const units: [number, string][] = [
    [60, "seconds"],
    [60, "minutes"],
    [24, "hours"],
    [365, "days"],
    [100, "years"],
  ]
  let value = seconds
  let name = "seconds"
  for (const [step, nextName] of units) {
    if (value < step) break
    value /= step
    name = nextName
  }
  if (name === "years" && value > 1000) return "centuries"
  const rounded = value >= 10 ? Math.floor(value) : Math.round(value * 10) / 10
  return `about ${rounded} ${name}`
}

function estimateSettingsCrackTimes(opts: {
  mode: PasswordMode
  length: number
  preferences: CharacterPreference[]
  excludeAmbiguous: boolean
  wordCount: number
  wordSeparator: WordSeparator
  includeNumber: boolean
}) {
  let entropyBits = 0
  if (opts.mode === "random") {
    let pool = 0
    if (opts.preferences.includes("Lowercase")) pool += opts.excludeAmbiguous ? 24 : 26
    if (opts.preferences.includes("Uppercase")) pool += opts.excludeAmbiguous ? 24 : 26
    if (opts.preferences.includes("Numbers")) pool += opts.excludeAmbiguous ? 8 : 10
    if (opts.preferences.includes("Symbols")) pool += opts.excludeAmbiguous ? 14 : 16
    entropyBits = pool > 0 ? opts.length * Math.log2(pool) : 0
  } else if (opts.mode === "memorable") {
    entropyBits =
      opts.wordCount * Math.log2(PASSPHRASE_WORD_POOL) +
      (opts.includeNumber ? Math.log2(90) : 0) +
      (opts.wordSeparator === "random" ? 2.5 : 0)
  } else {
    entropyBits =
      opts.wordCount * PRONOUNCEABLE_BITS_PER_CHUNK +
      (opts.includeNumber ? Math.log2(90) : 0) +
      (opts.wordSeparator === "random" ? 2.5 : 0)
  }
  const guesses = Math.pow(2, Math.max(entropyBits, 0))
  return {
    entropyBits: Math.round(entropyBits),
    offlineFast: formatCrackDuration(guesses, 1e10),
    offlineSlow: formatCrackDuration(guesses, 1e4),
  }
}

function getGenerationConflicts(opts: {
  mode: PasswordMode
  length: number
  preferences: CharacterPreference[]
  minimums: Record<CharacterPreference, number>
  excludeAmbiguous: boolean
  wordCount: number
  wordSeparator: WordSeparator
  capitalizeWords: boolean
  includeNumber: boolean
  targets: ComplianceTargetId[]
}): string[] {
  const conflicts: string[] = []
  const targetSet = new Set(opts.targets)

  if (opts.mode === "random") {
    const totalMin = opts.preferences.reduce((sum, pref) => sum + Math.max(0, opts.minimums[pref] || 0), 0)
    if (totalMin > opts.length) {
      conflicts.push(`Minimum character counts add up to ${totalMin}, which exceeds length ${opts.length}.`)
    }

    let pool = 0
    if (opts.preferences.includes("Lowercase")) pool += opts.excludeAmbiguous ? 24 : 26
    if (opts.preferences.includes("Uppercase")) pool += opts.excludeAmbiguous ? 24 : 26
    if (opts.preferences.includes("Numbers")) pool += opts.excludeAmbiguous ? 8 : 10
    if (opts.preferences.includes("Symbols")) pool += opts.excludeAmbiguous ? 14 : 32
    const maxBits = pool > 0 ? opts.length * Math.log2(pool) : 0

    const hasAlpha = opts.preferences.includes("Lowercase") || opts.preferences.includes("Uppercase")
    const hasNumbers = opts.preferences.includes("Numbers")

    if ((targetSet.has("nist") || targetSet.has("owasp")) && opts.length < 15) {
      conflicts.push(`NIST / OWASP require at least 15 characters (currently ${opts.length}).`)
    }
    if ((targetSet.has("cisa") || targetSet.has("ncsc")) && opts.length < 16) {
      conflicts.push(`CISA / NCSC require at least 16 characters (currently ${opts.length}).`)
    }
    if (targetSet.has("cis") && opts.length < 14) {
      conflicts.push(`CIS Controls v8.1 requires at least 14 characters (currently ${opts.length}).`)
    }
    const twelveMinStandards = (
      [
        ["pcidss", "PCI DSS v4.0.1"],
        ["iso27001", "ISO/IEC 27001"],
        ["soc2", "SOC 2"],
        ["hipaa", "HIPAA"],
        ["cyberessentials", "UK Cyber Essentials"],
        ["gdpr_nis2", "GDPR / NIS2"],
        ["bsi_anssi", "BSI / ANSSI"],
      ] as [ComplianceTargetId, string][]
    )
      .filter(([id]) => targetSet.has(id))
      .map(([, label]) => label)
    if (twelveMinStandards.length > 0 && opts.length < 12) {
      conflicts.push(`${twelveMinStandards.join(", ")} require at least 12 characters (currently ${opts.length}).`)
    }
    if (targetSet.has("pcidss") && !(hasAlpha && hasNumbers)) {
      conflicts.push("PCI DSS v4.0.1 requires both alphabetic (Lowercase or Uppercase) and Numbers enabled.")
    }
    if (targetSet.has("soc2") && opts.preferences.length < 3) {
      conflicts.push(`SOC 2 requires at least 3 character types (currently ${opts.preferences.length}).`)
    }
    if (targetSet.has("gdpr_nis2") && maxBits < 60) {
      conflicts.push(`GDPR / NIS2 requires 60+ bits of entropy, but these settings max out at ~${Math.round(maxBits)} bits.`)
    }
    if (targetSet.has("bsi_anssi")) {
      if (opts.preferences.length < 3 && opts.length < 16) {
        conflicts.push("BSI / ANSSI requires at least 3 character types (or a 16+ character passphrase).")
      }
      if (maxBits < 64) {
        conflicts.push(`BSI / ANSSI requires 64+ bits of entropy, but these settings max out at ~${Math.round(maxBits)} bits.`)
      }
    }
    if (targetSet.has("overview")) {
      if (opts.length < 15) {
        conflicts.push(`Overview requires at least 15 characters (currently ${opts.length}).`)
      }
      if (opts.preferences.length < 3) {
        conflicts.push(
          `Overview requires at least 3 character types (currently ${opts.preferences.length}: ${opts.preferences.join(", ") || "none"}).`
        )
      }
      if (maxBits < 60) {
        conflicts.push(`Overview requires 60+ bits of entropy, but these settings max out at ~${Math.round(maxBits)} bits.`)
      }
    }
    if (targetSet.has("guessing") && maxBits < 59.2) {
      conflicts.push(
        `Guessing time target requires ~60+ bits for years/centuries resistance, but these settings max out at ~${Math.round(maxBits)} bits.`
      )
    }
  } else {
    const hasLower = opts.preferences.includes("Lowercase")
    const hasUpper = opts.preferences.includes("Uppercase")
    const hasNumbers = opts.preferences.includes("Numbers")
    const hasSymbols = opts.preferences.includes("Symbols") && opts.wordSeparator !== " "
    if (!hasLower && !hasUpper) {
      conflicts.push("Memorable and Pronounceable styles require Lowercase or Uppercase letters enabled.")
    }
    const classes = (hasLower ? 1 : 0) + (hasUpper ? 1 : 0) + (hasNumbers ? 1 : 0) + (hasSymbols ? 1 : 0)
    if (targetSet.has("pcidss") && !hasNumbers) {
      conflicts.push("PCI DSS v4.0.1 requires Numbers enabled alongside letters.")
    }
    if (targetSet.has("soc2") && classes < 3) {
      conflicts.push("SOC 2 requires at least 3 character classes — enable at least 3 of Lowercase, Uppercase, Numbers, and Symbols.")
    }
    if (targetSet.has("overview") && classes < 3) {
      conflicts.push("Overview requires at least 3 character classes — enable at least 3 of Lowercase, Uppercase, Numbers, and Symbols.")
    }
    if (opts.wordCount <= 3 && opts.length < 16 && !hasNumbers && (targetSet.has("cisa") || targetSet.has("ncsc"))) {
      conflicts.push("Use at least 4 words/syllables or set minimum length to 16+ to reliably clear CISA / NCSC targets.")
    }
  }

  return conflicts
}

const PRESET_ESTIMATES: Partial<Record<PresetId, ReturnType<typeof estimateSettingsCrackTimes>>> = {
  maximum: estimateSettingsCrackTimes({
    mode: "random",
    length: 20,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  balanced: estimateSettingsCrackTimes({
    mode: "memorable",
    length: 20,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  baseline: estimateSettingsCrackTimes({
    mode: "random",
    length: 12,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  nist: estimateSettingsCrackTimes({
    mode: "random",
    length: 15,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  owasp: estimateSettingsCrackTimes({
    mode: "random",
    length: 15,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  cisa: estimateSettingsCrackTimes({
    mode: "random",
    length: 16,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  ncsc: estimateSettingsCrackTimes({
    mode: "memorable",
    length: 16,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  pcidss: estimateSettingsCrackTimes({
    mode: "random",
    length: 12,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  iso27001: estimateSettingsCrackTimes({
    mode: "random",
    length: 14,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  soc2: estimateSettingsCrackTimes({
    mode: "random",
    length: 14,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  hipaa: estimateSettingsCrackTimes({
    mode: "random",
    length: 14,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  cyberessentials: estimateSettingsCrackTimes({
    mode: "memorable",
    length: 15,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 3,
    wordSeparator: "-",
    includeNumber: true,
  }),
  cis: estimateSettingsCrackTimes({
    mode: "random",
    length: 14,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  gdpr_nis2: estimateSettingsCrackTimes({
    mode: "random",
    length: 15,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
  bsi_anssi: estimateSettingsCrackTimes({
    mode: "random",
    length: 16,
    preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
    excludeAmbiguous: false,
    wordCount: 4,
    wordSeparator: "-",
    includeNumber: true,
  }),
}

const GENERAL_PRESETS: { id: PresetId; title: string; badge: string; subtitle: string; example: string }[] = [
  {
    id: "maximum",
    title: "Maximum Compliance",
    badge: "All 12 standards",
    subtitle: "20-char Super Secure random password — aces all 12 industry standards, 7 pattern pillars, Guessing time & Overview.",
    example: "Q&+6yeF_8:3@JEEU!k4m",
  },
  {
    id: "balanced",
    title: "Balanced & Memorable",
    badge: "Easy to type",
    subtitle: "4-word random passphrase with dashes & number — clears all 12 industry standards & local pattern checks.",
    example: "Velvet-48-Quartz-ember-canyon",
  },
  {
    id: "baseline",
    title: "Just Secure Enough",
    badge: "Legacy sites",
    subtitle: "12-char random password — clears rainbow tables & pattern checks for sites with tighter length limits.",
    example: "k7!mP2#qR9@x",
  },
  {
    id: "custom",
    title: "Custom",
    badge: "Full control",
    subtitle: "Unlock every section below to customise style, length, character types, compliance targets & lookup sources.",
    example: "Your custom rules",
  },
]

const COMPLIANCE_PRESETS: { id: PresetId; title: string; badge: string; subtitle: string; example: string }[] = [
  {
    id: "nist",
    title: "NIST SP 800-63B-4",
    badge: "NIST only",
    subtitle: "15-char random password tailored specifically for US NIST single-factor & breach guidance.",
    example: "t9@Lm4#Vq8$Rp2x",
  },
  {
    id: "owasp",
    title: "OWASP",
    badge: "OWASP only",
    subtitle: "15-char random password tailored for OWASP Authentication Cheat Sheet & ASVS 5.0.",
    example: "W3!nK7_zB5+Hc8m",
  },
  {
    id: "cisa",
    title: "CISA",
    badge: "CISA only",
    subtitle: "16-char random password tailored for CISA length, randomness & uniqueness guidance.",
    example: "P6#rT2!yM9$dL4vQ",
  },
  {
    id: "ncsc",
    title: "UK NCSC",
    badge: "16+ / 3 words",
    subtitle: "4-word random passphrase aligned with UK NCSC multi-word & 16+ character guidance.",
    example: "harbor-74-Maple-cedar-Quill",
  },
  {
    id: "pcidss",
    title: "PCI DSS v4.0.1",
    badge: "12+ alnum",
    subtitle: "12-char alphanumeric & symbol password built for Payment Card Industry Req. 8.3.6.",
    example: "m8@Kq4#Vr9!z",
  },
  {
    id: "iso27001",
    title: "ISO/IEC 27001",
    badge: "Control 5.17",
    subtitle: "14-char strong random password meeting ISO 27001:2022 & ISO 27002 authentication controls.",
    example: "v5$Tn2#Rp8!wL4",
  },
  {
    id: "soc2",
    title: "SOC 2",
    badge: "CC6.1 / CC6.2",
    subtitle: "14-char 4-class random password aligned with AICPA SOC 2 audit baselines.",
    example: "H7!pW3@kN9$xQ2",
  },
  {
    id: "hipaa",
    title: "HIPAA",
    badge: "Healthcare",
    subtitle: "14-char random password meeting HIPAA Security Rule & NIST SP 800-66 safeguards.",
    example: "d4#Xm9!vC2$bR7",
  },
  {
    id: "cyberessentials",
    title: "Cyber Essentials",
    badge: "UK NCSC CE",
    subtitle: "3-word 15+ char passphrase clearing UK Cyber Essentials & Plus blocklist rules.",
    example: "cedar-52-Lantern-fjord",
  },
  {
    id: "cis",
    title: "CIS Controls v8.1",
    badge: "14+ chars",
    subtitle: "14-char random unique password tailored for CIS Control 5.2 standalone accounts.",
    example: "K9$fP3!mT6#rV2",
  },
  {
    id: "gdpr_nis2",
    title: "GDPR & NIS2",
    badge: "EU / UK",
    subtitle: "15-char high-entropy (60+ bit) password aligned with GDPR Art. 32 & NIS2 Art. 21.",
    example: "R4!nM8#wK2$pV6x",
  },
  {
    id: "bsi_anssi",
    title: "BSI & ANSSI",
    badge: "64+ bits",
    subtitle: "16-char high-entropy password meeting German BSI & French ANSSI 64+ bit benchmarks.",
    example: "B7@qL3$hN9!tW5vK",
  },
]

type SectionKey = "style" | "length" | "characters" | "compliance" | "lookup"

export function GeneratePage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { hashTypes, lookupSites, maxGenerationAttempts, ready } = useBootstrap()
  const { startLookup, stopLookup, clearLookup } = useLookupSession()
  const attemptLimit = maxGenerationAttempts || 10
  const commonHashTypes = hashTypes.filter((item) => item.common).map((item) => item.id)
  const [activePreset, setActivePreset] = useState<PresetId>("maximum")
  const isCustom = activePreset === "custom"
  const [passwordMode, setPasswordMode] = useState<PasswordMode>("random")
  const [length, setLength] = useState(20)
  const [preferences, setPreferences] = useState<CharacterPreference[]>(["Lowercase", "Uppercase", "Symbols", "Numbers"])
  const [minimums, setMinimums] = useState<Record<CharacterPreference, number>>({
    Lowercase: 2,
    Uppercase: 2,
    Symbols: 2,
    Numbers: 2,
  })
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false)
  const [wordCount, setWordCount] = useState(4)
  const [wordSeparator, setWordSeparator] = useState<WordSeparator>("-")
  const [capitalizeWords, setCapitalizeWords] = useState(true)
  const [includeNumber, setIncludeNumber] = useState(true)
  const [selectedTargets, setSelectedTargets] = useState<ComplianceTargetId[]>([...ALL_COMPLIANCE_TARGETS])
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    style: false,
    length: false,
    characters: false,
    compliance: false,
    lookup: false,
  })
  const [showInvalid, setShowInvalid] = useState(false)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [progressOpen, setProgressOpen] = useState(false)
  const [hashScope, setHashScope] = useState<HashScope>("common")
  const [selectedHashTypes, setSelectedHashTypes] = useState<string[]>([])
  const [lookupMode, setLookupMode] = useState<LookupMode>("strict")
  const lookupSiteIds = lookupSites.map((site) => site.id)
  const lookupSourceNames = publicLookupSourceNames(lookupSites)
  const lookupSourceCount = lookupSourceNames.length
  const [selectedLookupSites, setSelectedLookupSites] = useState<string[]>(() => readStoredLookupSites(lookupSiteIds))
  const [running, setRunning] = useState(false)
  const settingsLocked = !isCustom || running
  const runningRef = useRef(false)
  const [progress, setProgress] = useState(0)
  const completedChecksRef = useRef(0)
  const [statusTitle, setStatusTitle] = useState("Preparing lookup")
  const [statusSubtitle, setStatusSubtitle] = useState("Waiting to start")
  const [triedPasswords, setTriedPasswords] = useState<TriedPassword[]>([])
  const [lines, setLines] = useState<StatusLine[]>([])
  const [result, setResult] = useState<StreamEvent | null>(null)
  const [error, setError] = useState("")
  const [errorHeading, setErrorHeading] = useState("Could not finish")
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveMode, setSaveMode] = useState<"txt" | "print">("txt")
  const [exportFormat, setExportFormat] = useState<ExportFormat>("pdf")
  const [label, setLabel] = useState("")
  const [includeReport, setIncludeReport] = useState(true)
  const [yamlOpen, setYamlOpen] = useState(false)
  const [yamlDraft, setYamlDraft] = useState("")
  const [yamlError, setYamlError] = useState("")

  const previewPassword = result?.password || previewPasswordFromSettings(length, preferences)
  const previewStrength = passwordMode === "random" ? (preferences.length ? passwordStrength(previewPassword) : "NA") : "Strong Password"
  const missingTypes = preferences.length === 0
  const missingHashTypes = hashScope === "specific" && selectedHashTypes.length === 0
  const missingLookupSites = selectedLookupSites.length === 0
  const settingConflicts = getGenerationConflicts({
    mode: passwordMode,
    length,
    preferences,
    minimums,
    excludeAmbiguous,
    wordCount,
    wordSeparator,
    capitalizeWords,
    includeNumber,
    targets: selectedTargets,
  })
  const generateBlocked = missingTypes || missingHashTypes || missingLookupSites || settingConflicts.length > 0
  const generatedStrength = result?.password ? passwordStrength(result.password) : ""
  const compliesWithBestPractices = generatedStrength === "Strong Password"

  function autoFixSettingsForTargets() {
    setActivePreset("custom")
    const targetSet = new Set(selectedTargets)
    if (passwordMode === "random") {
      let nextPrefs = [...preferences]
      if ((targetSet.has("overview") || targetSet.has("soc2") || targetSet.has("bsi_anssi")) && nextPrefs.length < 3) {
        nextPrefs = ["Lowercase", "Uppercase", "Symbols", "Numbers"]
      } else if (targetSet.has("pcidss") && !((nextPrefs.includes("Lowercase") || nextPrefs.includes("Uppercase")) && nextPrefs.includes("Numbers"))) {
        if (!nextPrefs.includes("Lowercase") && !nextPrefs.includes("Uppercase")) nextPrefs.push("Lowercase")
        if (!nextPrefs.includes("Numbers")) nextPrefs.push("Numbers")
      } else if (nextPrefs.length === 0) {
        nextPrefs = ["Lowercase", "Uppercase", "Symbols", "Numbers"]
      }
      let minLen = length
      if (
        targetSet.has("pcidss") ||
        targetSet.has("iso27001") ||
        targetSet.has("soc2") ||
        targetSet.has("hipaa") ||
        targetSet.has("cyberessentials") ||
        targetSet.has("gdpr_nis2") ||
        targetSet.has("bsi_anssi")
      ) {
        minLen = Math.max(minLen, 12)
      }
      if (targetSet.has("cis")) {
        minLen = Math.max(minLen, 14)
      }
      if (targetSet.has("nist") || targetSet.has("owasp") || targetSet.has("overview")) {
        minLen = Math.max(minLen, 15)
      }
      if (targetSet.has("cisa") || targetSet.has("ncsc")) {
        minLen = Math.max(minLen, 16)
      }
      let pool = 0
      if (nextPrefs.includes("Lowercase")) pool += excludeAmbiguous ? 24 : 26
      if (nextPrefs.includes("Uppercase")) pool += excludeAmbiguous ? 24 : 26
      if (nextPrefs.includes("Numbers")) pool += excludeAmbiguous ? 8 : 10
      if (nextPrefs.includes("Symbols")) pool += excludeAmbiguous ? 14 : 32
      if ((targetSet.has("guessing") || targetSet.has("overview") || targetSet.has("gdpr_nis2")) && pool > 1) {
        minLen = Math.max(minLen, Math.ceil(60 / Math.log2(pool)))
      }
      if (targetSet.has("bsi_anssi") && pool > 1) {
        minLen = Math.max(minLen, Math.ceil(64 / Math.log2(pool)))
      }
      const totalMin = nextPrefs.reduce((sum, pref) => sum + Math.max(0, minimums[pref] || 0), 0)
      if (totalMin > minLen) {
        minLen = Math.min(128, totalMin)
      }
      setPreferences(nextPrefs)
      setLength(Math.min(128, minLen))
    } else {
      let nextPrefs = [...preferences]
      if (!nextPrefs.includes("Lowercase") && !nextPrefs.includes("Uppercase")) {
        nextPrefs.push("Lowercase")
      }
      if (targetSet.has("pcidss") && !nextPrefs.includes("Numbers")) {
        nextPrefs.push("Numbers")
        setIncludeNumber(true)
      }
      if (targetSet.has("overview") || targetSet.has("soc2")) {
        nextPrefs = ["Lowercase", "Uppercase", "Symbols", "Numbers"]
        setCapitalizeWords(true)
        setIncludeNumber(true)
        if (wordSeparator === " ") setWordSeparator("-")
      }
      setPreferences(nextPrefs)
      if (wordCount < 4 && (targetSet.has("cisa") || targetSet.has("ncsc"))) {
        setWordCount(4)
      }
      if (length < 16 && (targetSet.has("cisa") || targetSet.has("ncsc"))) {
        setLength(16)
      }
    }
    setError("")
    setShowInvalid(false)
    toast.success("Settings updated to satisfy your selected compliance targets")
  }

  function currentConfig(): GenerateConfig {
    return {
      preset: activePreset,
      mode: passwordMode,
      length,
      preferences,
      minimums,
      excludeAmbiguous,
      wordCount,
      wordSeparator,
      capitalizeWords,
      includeNumber,
      targets: selectedTargets,
      hashScope,
      hashTypes: selectedHashTypes,
      lookupMode,
      lookupSites: selectedLookupSites,
    }
  }

  function applyPartialConfig(cfg: PartialGenerateConfig) {
    if (cfg.preset && cfg.preset !== "custom" && !cfg.hasCustomOverrides) {
      applyPreset(cfg.preset)
    } else if (cfg.preset === "custom" || cfg.hasCustomOverrides) {
      if (cfg.preset && cfg.preset !== "custom") {
        applyPreset(cfg.preset)
      }
      setActivePreset("custom")
      setOpenSections((current) => ({ ...current, style: true }))
      if (cfg.mode !== undefined) setPasswordMode(cfg.mode)
      if (cfg.length !== undefined) setLength(cfg.length)
      if (cfg.preferences !== undefined) setPreferences(cfg.preferences)
      if (cfg.minimums !== undefined) {
        setMinimums((current) => ({ ...current, ...cfg.minimums }))
      }
      if (cfg.excludeAmbiguous !== undefined) setExcludeAmbiguous(cfg.excludeAmbiguous)
      if (cfg.wordCount !== undefined) setWordCount(cfg.wordCount)
      if (cfg.wordSeparator !== undefined) setWordSeparator(cfg.wordSeparator)
      if (cfg.capitalizeWords !== undefined) setCapitalizeWords(cfg.capitalizeWords)
      if (cfg.includeNumber !== undefined) setIncludeNumber(cfg.includeNumber)
      if (cfg.targets !== undefined) setSelectedTargets(cfg.targets)
    }

    if (cfg.hashScope !== undefined) {
      setHashScope(cfg.hashScope)
      if (cfg.hashScope === "specific" && (!cfg.hashTypes || cfg.hashTypes.length === 0) && selectedHashTypes.length === 0) {
        setSelectedHashTypes(commonHashTypes)
      }
    }
    if (cfg.hashTypes !== undefined) setSelectedHashTypes(cfg.hashTypes)
    if (cfg.lookupMode !== undefined) setLookupMode(cfg.lookupMode)
    if (cfg.lookupSites !== undefined && cfg.lookupSites.length > 0) {
      setSelectedLookupSites(cfg.lookupSites)
      storeLookupSites(cfg.lookupSites)
    }
    setShowInvalid(false)
    setError("")
  }

  async function copyShareLink() {
    const url = buildShareableGenerateUrl(currentConfig())
    try {
      await navigator.clipboard.writeText(url)
      toast.success("Shareable settings link copied", {
        description: "Anyone opening this link gets your exact password generation settings prefilled.",
      })
    } catch {
      toast.error("Could not access clipboard")
    }
  }

  async function copyYamlConfig() {
    const yaml = serializeGenerateConfigToYaml(currentConfig())
    try {
      await navigator.clipboard.writeText(yaml)
      toast.success("YAML config copied", {
        description: "Paste it into notes, docs, or back into StablePass via Paste YAML.",
      })
    } catch {
      toast.error("Could not access clipboard")
    }
  }

  function openPasteYamlDialog() {
    setYamlError("")
    setYamlDraft("")
    setYamlOpen(true)
  }

  async function pasteYamlFromClipboard() {
    try {
      const clip = await navigator.clipboard.readText()
      setYamlDraft(clip)
      setYamlError("")
    } catch {
      setYamlError("Could not read from clipboard — paste your YAML directly into the box below.")
    }
  }

  function loadCurrentYamlIntoEditor() {
    setYamlDraft(serializeGenerateConfigToYaml(currentConfig()))
    setYamlError("")
  }

  function applyPastedYaml() {
    const parsed = parseGenerateConfigFromYaml(
      yamlDraft,
      lookupSiteIds,
      hashTypes.map((item) => item.id)
    )
    if (!parsed.ok) {
      setYamlError(parsed.error)
      return
    }
    applyPartialConfig(parsed.config)
    setYamlOpen(false)
    setYamlError("")
    toast.success("YAML configuration applied", {
      description: "Your password generation settings have been updated from YAML.",
    })
  }

  useEffect(() => {
    const parsedFromUrl = parseGenerateConfigFromParams(
      searchParams,
      lookupSiteIds,
      hashTypes.map((item) => item.id)
    )
    if (parsedFromUrl) {
      applyPartialConfig(parsedFromUrl)
      const isSimplePreset =
        parsedFromUrl.preset &&
        parsedFromUrl.preset !== "custom" &&
        !parsedFromUrl.hasCustomOverrides &&
        !parsedFromUrl.hashScope &&
        !parsedFromUrl.lookupMode &&
        !parsedFromUrl.lookupSites
      if (isSimplePreset) {
        const matched = [...GENERAL_PRESETS, ...COMPLIANCE_PRESETS].find((item) => item.id === parsedFromUrl.preset)
        setSearchParams({}, { replace: true })
        toast.success(`${matched?.title ?? parsedFromUrl.preset?.toUpperCase()} preset applied — ready to generate!`)
      } else {
        toast.success("Loaded shared password generation settings from URL")
      }
      return
    }
    if (!(location.state as { generateStrong?: boolean } | null)?.generateStrong) {
      return
    }
    applyRecommended()
    navigate(".", { replace: true, state: {} })
    toast.success("Recommended settings applied. Generate a strong password when you are ready.")
    // Apply shared URL config, requested preset, or recommended settings once on entry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function toggleSection(key: SectionKey) {
    setOpenSections((current) => ({ ...current, [key]: !current[key] }))
  }

  function applyPreset(preset: PresetId) {
    setActivePreset(preset)
    setShowInvalid(false)
    setError("")
    if (preset === "custom") {
      setOpenSections((current) => ({ ...current, style: true }))
      return
    }
    setOpenSections({ style: false, length: false, characters: false, compliance: false, lookup: false })
    if (preset === "maximum") {
      setPasswordMode("random")
      setLength(20)
      setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setMinimums({ Lowercase: 2, Uppercase: 2, Symbols: 2, Numbers: 2 })
      setExcludeAmbiguous(false)
      setSelectedTargets([...ALL_COMPLIANCE_TARGETS])
      return
    }
    if (preset === "balanced") {
      setPasswordMode("memorable")
      setLength(16)
      setWordCount(4)
      setWordSeparator("-")
      setCapitalizeWords(true)
      setIncludeNumber(true)
      setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setMinimums({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setExcludeAmbiguous(false)
      setSelectedTargets([...ALL_COMPLIANCE_TARGETS])
      return
    }
    if (preset === "nist") {
      setPasswordMode("random")
      setLength(15)
      setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setMinimums({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setExcludeAmbiguous(false)
      setSelectedTargets(["nist"])
      return
    }
    if (preset === "owasp") {
      setPasswordMode("random")
      setLength(15)
      setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setMinimums({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setExcludeAmbiguous(false)
      setSelectedTargets(["owasp"])
      return
    }
    if (preset === "cisa") {
      setPasswordMode("random")
      setLength(16)
      setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setMinimums({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setExcludeAmbiguous(false)
      setSelectedTargets(["cisa"])
      return
    }
    if (preset === "ncsc") {
      setPasswordMode("memorable")
      setLength(16)
      setWordCount(4)
      setWordSeparator("-")
      setCapitalizeWords(true)
      setIncludeNumber(true)
      setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setMinimums({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setExcludeAmbiguous(false)
      setSelectedTargets(["ncsc"])
      return
    }
    if (preset === "pcidss") {
      setPasswordMode("random")
      setLength(12)
      setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setMinimums({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 2 })
      setExcludeAmbiguous(false)
      setSelectedTargets(["pcidss"])
      return
    }
    if (preset === "iso27001" || preset === "soc2" || preset === "hipaa" || preset === "cis") {
      setPasswordMode("random")
      setLength(14)
      setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setMinimums({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setExcludeAmbiguous(false)
      setSelectedTargets([preset])
      return
    }
    if (preset === "cyberessentials") {
      setPasswordMode("memorable")
      setLength(15)
      setWordCount(3)
      setWordSeparator("-")
      setCapitalizeWords(true)
      setIncludeNumber(true)
      setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setMinimums({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setExcludeAmbiguous(false)
      setSelectedTargets(["cyberessentials"])
      return
    }
    if (preset === "gdpr_nis2") {
      setPasswordMode("random")
      setLength(15)
      setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setMinimums({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setExcludeAmbiguous(false)
      setSelectedTargets(["gdpr_nis2"])
      return
    }
    if (preset === "bsi_anssi") {
      setPasswordMode("random")
      setLength(16)
      setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setMinimums({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setExcludeAmbiguous(false)
      setSelectedTargets(["bsi_anssi"])
      return
    }
    // baseline: "Just Secure Enough"
    setPasswordMode("random")
    setLength(12)
    setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
    setMinimums({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
    setExcludeAmbiguous(false)
    setSelectedTargets(["patterns"])
  }

  function applyRecommended() {
    applyPreset("maximum")
  }

  function toggleTarget(id: ComplianceTargetId, checked: boolean) {
    setActivePreset("custom")
    setSelectedTargets((current) => {
      const next = checked
        ? current.includes(id) ? current : [...current, id]
        : current.filter((item) => item !== id)
      if (checked && passwordMode === "random") {
        const target = COMPLIANCE_TARGETS.find((item) => item.id === id)
        if (target?.minLength && length < target.minLength) {
          setLength(target.minLength)
        }
        if (id === "overview" && preferences.length < 3) {
          setPreferences(["Lowercase", "Uppercase", "Symbols", "Numbers"])
        }
      }
      return next
    })
  }

  function toggleCharacterType(type: CharacterPreference, checked: boolean) {
    setActivePreset("custom")
    if (type === "Uppercase") {
      setCapitalizeWords(checked)
    } else if (type === "Numbers") {
      setIncludeNumber(checked)
    }
    setPreferences((current) => {
      const next = checked
        ? current.includes(type) ? current : [...current, type]
        : current.filter((item) => item !== type)
      if (next.length) {
        setShowInvalid(false)
      }
      return next
    })
  }

  function showError(message: string, title = "Could not finish") {
    setError(message)
    setErrorHeading(title)
    if (message) {
      toast.error(title, { description: message, duration: 6000 })
    }
  }

  function markGenerateInvalid() {
    setShowInvalid(true)
    if (!preferences.length && passwordMode === "random") {
      showError("Choose at least one character type before generating a password.")
      return
    }
    if (settingConflicts.length) {
      showError(
        `${settingConflicts.join(" ")} Adjust length/character types or untick conflicting targets.`,
        "Settings conflict with selected targets"
      )
      return
    }
    if (hashScope === "specific" && !selectedHashTypes.length) {
      showError(errorMessage("NoHashTypes"))
      return
    }
    if (!selectedLookupSites.length) {
      showError(errorMessage("NoLookupSites"))
    }
  }

  async function generate(override?: GenerateSettings) {
    if (runningRef.current) return
    const nextLength = override?.length ?? length
    const nextPreferences = override?.preferences ?? preferences
    const nextMinimums = override?.minimums ?? minimums
    if (passwordMode === "random" && !nextPreferences.length) {
      markGenerateInvalid()
      return
    }
    if (!override && settingConflicts.length) {
      markGenerateInvalid()
      return
    }
    if (hashScope === "specific" && !selectedHashTypes.length) {
      markGenerateInvalid()
      return
    }
    if (!selectedLookupSites.length) {
      markGenerateInvalid()
      return
    }

    const { controller, lookupId } = await startLookup()
    runningRef.current = true
    setRunning(true)
    setShowInvalid(false)
    setError("")
    setResult(null)
    setLines([])
    setProgress(0)
    setStatusTitle("Generating and checking")
    setStatusSubtitle("Looking for a password that has not been found online")
    setTriedPasswords([])

    const formData = new FormData()
    formData.append("PasswordMode", passwordMode)
    nextPreferences.forEach((preference) => formData.append("Passwordpreferences[]", preference))
    formData.append("PasswordLength", String(nextLength))
    characterOptions.forEach((option) => {
      formData.append("PasswordCharactersAmount[]", String(nextPreferences.includes(option.id) ? nextMinimums[option.id] : 0))
    })
    formData.append("ExcludeAmbiguous", excludeAmbiguous ? "true" : "false")
    if (passwordMode !== "random") {
      formData.append("WordCount", String(wordCount))
      formData.append("WordSeparator", wordSeparator)
      formData.append("CapitalizeWords", capitalizeWords && nextPreferences.includes("Uppercase") ? "true" : "false")
      formData.append("IncludeNumber", includeNumber && nextPreferences.includes("Numbers") ? "true" : "false")
    }
    selectedTargets.forEach((target) => formData.append("RequiredTargets[]", target))
    formData.append("lookupId", lookupId)
    appendLookupSettings(formData, {
      hashScope,
      hashTypes: selectedHashTypes,
      lookupMode,
      lookupSites: selectedLookupSites,
    })

    const outcome: { completed: StreamEvent | null; failed: StreamEvent | null } = {
      completed: null,
      failed: null,
    }

    try {
      await postLookupStream("/process-stream", formData, (event) => {
        if (event.event === "complete") {
          outcome.completed = event
          return
        }
        if (event.event === "error") {
          outcome.failed = event
          return
        }
        if (event.message) {
          setLines((current) => [...current, { level: event.level || "info", message: event.message || "" }])
        }
        if (event.event === "candidate_rejected" && event.password) {
          const attempt = event.attempt || 1
          const detail = event.reasons?.length
            ? event.reasons.join("; ")
            : event.message || "Did not comply with selected targets."
          setTriedPasswords((current) => [
            ...current,
            {
              id: `compliance-${attempt}-${current.length}-${event.password}`,
              attempt,
              password: event.password || "",
              status: "compliance_failed",
              detail,
            },
          ])
          setStatusTitle(`Filtering candidates for compliance`)
          setStatusSubtitle(detail)
        }
        if (event.event === "attempt_start" && event.password) {
          const attempt = event.attempt || 1
          const id = `lookup-${attempt}`
          completedChecksRef.current = 0
          setProgress(0)
          setTriedPasswords((current) => [
            ...current.filter((item) => item.id !== id),
            { id, attempt, password: event.password || "", status: "checking" },
          ])
        }
        if (event.event === "attempt_result" && event.password) {
          const attempt = event.attempt || 1
          const id = `lookup-${attempt}`
          const accepted = event.result === "pass"
          const matchDetail = event.matches?.length
            ? `Matched on ${event.matches.map((item) => `${item.site}${item.hash_type ? ` (${item.hash_type})` : ""}`).join(", ")}.`
            : accepted
              ? "Passed selected targets and cleared the sites that responded."
              : "This password was not accepted."
          setTriedPasswords((current) => [
            ...current.filter((item) => item.id !== id),
            {
              id,
              attempt,
              password: event.password || "",
              status: accepted ? "accepted" : "failed",
              detail: matchDetail,
            },
          ])
        }
        if (event.event === "attempt_start" || event.event === "site_start" || event.event === "site_result") {
          const attempt = event.attempt || 1
          const limit = event.max_attempts || attemptLimit
          const passwordLabel = event.password ? ` ("${event.password}")` : ""
          setStatusTitle(`Attempt ${attempt} of ${limit}${passwordLabel}`)
        }
        if (event.event === "site_start" || event.event === "site_result") {
          const total = event.site_total || 1
          if (event.event === "site_result") {
            completedChecksRef.current += 1
            setProgress(Math.round((completedChecksRef.current / total) * 100))
          }
          setStatusSubtitle(`${event.site || "Lookup"} · ${event.hash_type || ""}`)
        }
      }, controller.signal)

      if (controller.signal.aborted || outcome.failed?.error === "Stopped") {
        setTriedPasswords((current) => markTriedPasswordsStopped(current))
        setStatusTitle("Lookup stopped")
        setStatusSubtitle("This lookup was stopped. You can start another one.")
        return
      }
      if (outcome.failed) {
        showError(errorMessage(outcome.failed.error, outcome.failed.message), errorTitle(outcome.failed.error))
        setStatusTitle(
          outcome.failed.error === "NoSafePasswordFound"
            ? `Stopped after ${attemptLimit} failed passwords`
            : "Lookup stopped"
        )
        return
      }
      if (!outcome.completed) {
        showError(errorMessage())
        return
      }
      setResult(outcome.completed)
      setProgress(100)
      setStatusTitle(`Finished after ${outcome.completed.attempts?.length || 1} attempt${(outcome.completed.attempts?.length || 1) === 1 ? "" : "s"}`)
      setStatusSubtitle(`Accepted password: ${outcome.completed.password}`)
    } catch (error) {
      if (isAbortError(error) || controller.signal.aborted) {
        setTriedPasswords((current) => markTriedPasswordsStopped(current))
        setStatusTitle("Lookup stopped")
        setStatusSubtitle("This lookup was stopped. You can start another one.")
        return
      }
      showError(errorMessage())
    } finally {
      clearLookup()
      runningRef.current = false
      setRunning(false)
    }
  }

  function stopGenerate() {
    stopLookup()
    setTriedPasswords((current) => markTriedPasswordsStopped(current))
    setStatusTitle("Lookup stopped")
    setStatusSubtitle("This lookup was stopped. You can start another one.")
    setError("")
  }

  function updateSelectedLookupSites(siteIds: string[]) {
    setSelectedLookupSites(siteIds)
    storeLookupSites(siteIds)
  }

  async function copyPassword() {
    if (!result?.password) return
    await navigator.clipboard.writeText(result.password)
    toast.success("Password copied")
  }

  function exportPassword() {
    if (!result?.password) return
    const site = label.trim() || "StablePass"
    if (saveMode === "print" || exportFormat === "pdf") {
      printHtml(
        buildStyledReportHtml({
          reportKind: "Generated Password",
          label: site,
          password: result.password,
          strength: result.passwordstrength,
          leakStatus: "safe",
          analysis: result.analysis,
          includeFullReport: includeReport,
        })
      )
    } else {
      const report = includeReport
        ? result.analysis
          ? `\r\n\r\n${formatAnalyzeReport(result.analysis, result.password)}`
          : `\r\n\r\n${formatPasswordReport(result, result.password)}`
        : ""
      const contents = `Label: ${site}\r\nPassword: ${result.password}\r\nPassword Strength: ${result.passwordstrength}${report}`
      downloadTextFile(labeledFilename(site, "GeneratedPassword"), contents)
    }
    setSaveOpen(false)
    setLabel("")
  }

  const liveCrack = estimateSettingsCrackTimes({
    mode: passwordMode,
    length,
    preferences,
    excludeAmbiguous,
    wordCount,
    wordSeparator,
    includeNumber,
  })

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      <section className="animate-rise grid gap-3">
        <p className="text-sm font-medium text-primary">Secure password generator</p>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
          Create a password that makes it hard for attackers.
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Choose the length and character mix, then generate. StablePass hashes each candidate and checks public leak sources before showing it to you.
        </p>
        <p className="max-w-2xl text-sm text-muted-foreground">
          For what this tool is, see the{" "}
          <Link className="text-foreground underline-offset-4 hover:underline" to="/">
            landing page
          </Link>
          . For hashing, attacks, and a real-life example, see{" "}
          <Link className="text-foreground underline-offset-4 hover:underline" to="/understand">
            Understand
          </Link>
          .
        </p>
      </section>

      <HowThisWorks
        steps={[
          "You choose your Password Generation Settings.",
          "We hash the candidate.",
          `We look through ${lookupSourceCount} popular leak and rainbow-table source${lookupSourceCount === 1 ? "" : "s"}: ${formatLookupSourceList(lookupSourceNames)}.`,
          "If it is cracked or found, we discard it.",
          "If it is not found, we show it to you.",
        ]}
        note="The password is not stored. Sites that time out are skipped. Fast stops at the first match; Complete checks every selected source."
      />

      <Card className="animate-rise min-w-0 shadow-sm">
        <CardHeader>
          <CardTitle>Generated Password</CardTitle>
          <CardDescription>Copy it into a password manager. Nothing is stored on the server.</CardDescription>
        </CardHeader>
        <CardContent className="grid min-w-0 grid-cols-1 gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <div
                role="status"
                aria-live="polite"
                aria-label="Generated password"
                className="flex h-11 w-full cursor-default items-center gap-2 rounded-md border border-dashed border-border/90 bg-muted/50 px-3 pr-10 text-base select-none"
              >
                {running ? (
                  <>
                    <Loader2Icon className="size-4 shrink-0 animate-spin text-primary" />
                    <span className="truncate text-sm text-muted-foreground">
                      Generating &amp; checking against leak sources…
                    </span>
                  </>
                ) : result?.password ? (
                  <span
                    className={`truncate font-mono text-base text-foreground select-all ${!passwordVisible ? "password-mask" : ""}`}
                  >
                    {result.password}
                  </span>
                ) : (
                  <span className="truncate text-sm text-muted-foreground">
                    Click Generate password to create one (read-only)
                  </span>
                )}
              </div>
              {!running && result?.password ? (
                <button
                  type="button"
                  onClick={() => setPasswordVisible((current) => !current)}
                  aria-label={passwordVisible ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {passwordVisible ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap shrink-0 gap-2">
              <GuardedAction blocked={!running && (!ready || generateBlocked)} onBlocked={markGenerateInvalid}>
                <Button
                  type="button"
                  size="lg"
                  className="h-11 w-full px-5 text-base sm:w-auto disabled:pointer-events-none disabled:cursor-not-allowed"
                  onClick={() => generate()}
                  disabled={running || !ready || generateBlocked}
                >
                  <SparklesIcon />
                  {running ? "Generating…" : "Generate password"}
                </Button>
              </GuardedAction>
              {running ? (
                <Button type="button" variant="outline" size="lg" className="h-11 px-4 text-base" onClick={stopGenerate}>
                  <SquareIcon />
                  Stop
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-11 px-4 text-base"
                disabled={!result?.password || running}
                onClick={() =>
                  navigate("/analyse", {
                    state: { password: result?.password, analysis: result?.analysis },
                  })
                }
              >
                <ShieldCheckIcon />
                Analyse
              </Button>
            </div>
          </div>
          {error ? (
            <Alert variant="destructive">
              <ShieldAlertIcon />
              <AlertTitle>{errorHeading}</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          {result?.password && !running ? (
            <div className="grid gap-3">
              <Alert variant="success">
                <ShieldCheckIcon />
                <AlertTitle>This password was not found in rainbow tables and is safe to use</AlertTitle>
                <AlertDescription>
                  The selected leak and rainbow-table sources did not find or reverse this password.
                </AlertDescription>
              </Alert>
              <Alert variant={compliesWithBestPractices ? "success" : "destructive"}>
                {compliesWithBestPractices ? <ShieldCheckIcon /> : <ShieldAlertIcon />}
                <AlertTitle>
                  {compliesWithBestPractices
                    ? "This password complies with best practices"
                    : "This password does not comply with best practices"}
                </AlertTitle>
                <AlertDescription>
                  {compliesWithBestPractices
                    ? "It meets the recommended length and character mix."
                    : "It does not meet the recommended length and character mix."}
                </AlertDescription>
              </Alert>
              {result.passwordstrength ? (
                <Alert
                  variant={
                    result.passwordstrength === "Strong Password"
                      ? "success"
                      : result.passwordstrength === "Medium Password"
                        ? "warning"
                        : "destructive"
                  }
                >
                  {result.passwordstrength === "Strong Password" ? <ShieldCheckIcon /> : <ShieldAlertIcon />}
                  <AlertTitle>{result.passwordstrength}</AlertTitle>
                  <AlertDescription>
                    <div className="grid gap-1 pt-0.5">
                      <p>These reasons come from the generated password.</p>
                      <ul className="grid gap-0.5 text-xs">
                        {passwordStrengthReasons(result.password || "").map((reason) => (
                          <li key={reason.text} className={reason.ok ? "opacity-90" : "font-medium"}>
                            {reason.ok ? "Has: " : "Needs: "}
                            {reason.text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </AlertDescription>
                </Alert>
              ) : null}
            </div>
          ) : null}
          <ResultActions
            disabled={!result?.password || running}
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

          <div className="min-w-0 overflow-hidden rounded-xl border bg-muted/20">
            <button
              type="button"
              onClick={() => setProgressOpen((current) => !current)}
              className="grid w-full min-w-0 grid-cols-1 gap-2 px-4 py-3 text-left transition-colors hover:bg-muted/40"
            >
              <div className="flex min-w-0 items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {running || lines.length > 0 || triedPasswords.length > 0 ? statusTitle : "Lookup progress"}
                  </p>
                  <p className="text-xs text-muted-foreground sm:truncate">
                    {running || lines.length > 0 || triedPasswords.length > 0
                      ? statusSubtitle
                      : "Site checks and tried passwords run here when you generate a password."}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {running || lines.length > 0 || triedPasswords.length > 0 ? (
                    <span className="text-xs tabular-nums text-muted-foreground">{Math.round(progress)}%</span>
                  ) : null}
                  {progressOpen ? (
                    <ChevronUpIcon className="size-4 text-muted-foreground" />
                  ) : (
                    <ChevronDownIcon className="size-4 text-muted-foreground" />
                  )}
                </div>
              </div>
              {running || lines.length > 0 || triedPasswords.length > 0 ? (
                <Progress value={progress} className="h-1.5" />
              ) : null}
            </button>
            {progressOpen ? (
              <div className="border-t p-3">
                {running || lines.length > 0 || triedPasswords.length > 0 ? (
                  <StatusPane
                    visible
                    title={statusTitle}
                    subtitle={statusSubtitle}
                    progress={progress}
                    lines={lines}
                    action={
                      running ? (
                        <Button type="button" variant="outline" className="w-full" onClick={stopGenerate}>
                          <SquareIcon />
                          Stop
                        </Button>
                      ) : null
                    }
                  >
                    <TriedPasswords attempts={triedPasswords} limit={attemptLimit} visible={running || triedPasswords.length > 0} embedded />
                  </StatusPane>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Click Generate password above to watch live rainbow-table checks and tried candidates here.
                  </p>
                )}
              </div>
            ) : null}
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-6 border-t pt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-base font-semibold">Password Generation Settings</h2>
                <p className="text-sm text-muted-foreground">
                  Choose a preset or switch to Custom to adjust style, length, character mix, compliance targets, and lookup options.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={copyShareLink}
                >
                  <Link2Icon className="size-3.5" />
                  Copy link
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={copyYamlConfig}
                >
                  <CopyIcon className="size-3.5" />
                  Copy YAML
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={openPasteYamlDialog}
                  disabled={running}
                >
                  <ClipboardPasteIcon className="size-3.5" />
                  Paste YAML
                </Button>
              </div>
            </div>
          <div className="grid min-w-0 grid-cols-1 gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Quick presets</Label>
              <span className="text-xs text-muted-foreground">
                {isCustom
                  ? "Custom mode active — edit any section below."
                  : "Preset locked — choose Custom to edit individual sections."}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {GENERAL_PRESETS.map((preset) => {
                const active = activePreset === preset.id
                const est = PRESET_ESTIMATES[preset.id] ?? liveCrack
                const presetCrackText =
                  est.offlineFast === est.offlineSlow
                    ? `${est.offlineFast} (fast GPU & slow hash)`
                    : `${est.offlineFast} (fast GPU) · ${est.offlineSlow} (slow hash)`
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`grid min-w-0 grid-cols-1 gap-2 rounded-xl border p-3.5 text-left transition-colors ${
                      active
                        ? "border-primary bg-primary/10 ring-1 ring-primary"
                        : "bg-card hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{preset.title}</span>
                      <Badge variant={active ? "default" : "secondary"} className="shrink-0 text-[11px]">
                        {preset.badge}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">{preset.subtitle}</span>
                    <span className="w-fit max-w-full truncate rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-foreground">
                      e.g. {preset.example}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary">
                      <ClockIcon className="size-3.5 shrink-0" />
                      <span>Est. crack time: {presetCrackText}</span>
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs text-muted-foreground uppercase tracking-wide">
                  Single-standard compliance presets (all 12)
                </Label>
                <Link
                  to="/compliance"
                  className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                >
                  Compare all 12 standards →
                </Link>
              </div>
              <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {COMPLIANCE_PRESETS.map((preset) => {
                  const active = activePreset === preset.id
                  const est = PRESET_ESTIMATES[preset.id] ?? liveCrack
                  const presetCrackText =
                    est.offlineFast === est.offlineSlow
                      ? `${est.offlineFast} (GPU & slow)`
                      : `${est.offlineFast} (GPU) · ${est.offlineSlow} (slow)`
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className={`grid min-w-0 grid-cols-1 content-between gap-2 overflow-hidden rounded-xl border p-3 text-left transition-colors ${
                        active
                          ? "border-primary bg-primary/10 ring-1 ring-primary"
                          : "bg-card hover:bg-muted/50"
                      }`}
                    >
                      <div className="grid min-w-0 gap-1.5">
                        <div className="flex min-w-0 items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-2">
                            <ComplianceBodyLogo id={preset.id} size="sm" />
                            <span className="truncate text-xs font-semibold sm:text-sm">{preset.title}</span>
                          </span>
                          <ComplianceRegionIcon id={preset.id} />
                        </div>
                        <span className="break-words text-[11px] leading-snug text-muted-foreground">
                          {preset.subtitle}
                        </span>
                      </div>
                      <div className="grid min-w-0 gap-1">
                        <span className="w-fit max-w-full truncate rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-foreground">
                          e.g. {preset.example}
                        </span>
                        <span className="inline-flex min-w-0 items-center gap-1 text-[10px] font-medium text-primary">
                          <ClockIcon className="size-3 shrink-0" />
                          <span className="truncate">{presetCrackText}</span>
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
            {!result?.passwordstrength || running ? (
              <div className="grid gap-1.5 rounded-xl border bg-muted/30 px-3 py-2.5 sm:flex sm:flex-wrap sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Estimated strength:</span>
                  <span className={`text-sm font-medium ${strengthTone(previewStrength)}`}>{previewStrength}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <ClockIcon className="size-3.5 shrink-0 text-primary" />
                  <span>
                    Est. crack time: <strong className="text-foreground">{liveCrack.offlineFast}</strong> (fast GPU) ·{" "}
                    <strong className="text-foreground">{liveCrack.offlineSlow}</strong> (slow hash)
                  </span>
                </div>
              </div>
            ) : null}
            {settingConflicts.length > 0 ? (
              <Alert variant="destructive">
                <ShieldAlertIcon />
                <AlertTitle>Settings cannot meet your selected Compliance &amp; quality targets</AlertTitle>
                <AlertDescription>
                  <div className="grid gap-2">
                    <ul className="grid list-disc gap-1 pl-4 text-xs">
                      {settingConflicts.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      <Button type="button" size="sm" variant="outline" onClick={autoFixSettingsForTargets}>
                        Auto-fix settings to match targets
                      </Button>
                    </div>
                  </div>
                </AlertDescription>
              </Alert>
            ) : null}
          </div>

          <div className="grid gap-2">
            {!isCustom ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                <span>Settings below are locked to the selected preset (you can still expand them to view).</span>
                <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => applyPreset("custom")}>
                  Switch to Custom to edit
                </Button>
              </div>
            ) : null}

            {/* 1. Password style */}
            <div className={`rounded-xl border ${!isCustom ? "opacity-85" : ""}`}>
              <button
                type="button"
                onClick={() => toggleSection("style")}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">Password style</p>
                  <p className="text-xs text-muted-foreground">Super Secure random, Memorable passphrase, or Pronounceable</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="shrink-0">
                    {passwordMode === "random"
                      ? "Super Secure"
                      : passwordMode === "memorable"
                        ? `Memorable · ${wordCount} words`
                        : `Pronounceable · ${wordCount}`}
                  </Badge>
                  {openSections.style ? <ChevronUpIcon className="size-4 text-muted-foreground" /> : <ChevronDownIcon className="size-4 text-muted-foreground" />}
                </div>
              </button>
              {openSections.style ? (
                <div className={`grid gap-4 border-t p-4 ${settingsLocked ? "pointer-events-none opacity-65" : ""}`}>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {PASSWORD_MODES.map((mode) => {
                      const active = passwordMode === mode.id
                      const modeCrack = estimateSettingsCrackTimes({
                        mode: mode.id,
                        length,
                        preferences,
                        excludeAmbiguous,
                        wordCount,
                        wordSeparator,
                        includeNumber,
                      })
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          disabled={settingsLocked}
                          onClick={() => {
                            setPasswordMode(mode.id)
                            setShowInvalid(false)
                            setError("")
                          }}
                          className={`grid min-w-0 grid-cols-1 gap-1.5 rounded-xl border p-3 text-left transition-colors ${
                            active
                              ? "border-primary bg-primary/10 ring-1 ring-primary"
                              : "bg-card hover:bg-muted/50"
                          }`}
                        >
                          <span className="text-sm font-medium">{mode.title}</span>
                          <span className="text-xs text-muted-foreground">{mode.subtitle}</span>
                          <span className="w-fit rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] text-foreground break-all">
                            {mode.example}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                            <ClockIcon className="size-3 shrink-0" />
                            <span>Crack time: {modeCrack.offlineFast} (GPU)</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  {passwordMode !== "random" ? (
                    <div className="grid gap-4 rounded-xl border bg-muted/20 p-4">
                      <div className="grid gap-2">
                        <div className="flex items-center justify-between">
                          <Label htmlFor="word-count">
                            {passwordMode === "memorable" ? "Number of words" : "Number of syllables"}
                          </Label>
                          <span className="text-sm tabular-nums">{wordCount}</span>
                        </div>
                        <Slider
                          id="word-count"
                          min={3}
                          max={7}
                          step={1}
                          disabled={settingsLocked}
                          value={[wordCount]}
                          onValueChange={(value) => setWordCount(value[0] ?? 4)}
                        />
                        <p className="text-xs text-muted-foreground">
                          {passwordMode === "memorable"
                            ? "4+ unrelated random words easily clear NIST, OWASP, CISA, and NCSC length guidance."
                            : "4+ random non-dictionary syllables are easy to pronounce and avoid all dictionary attacks."}
                        </p>
                      </div>

                      <div className="grid gap-2">
                        <Label>Separator</Label>
                        <div className="flex flex-wrap gap-2">
                          {SEPARATOR_OPTIONS.map((sep) => (
                            <Button
                              key={sep.id}
                              type="button"
                              size="sm"
                              disabled={settingsLocked}
                              variant={wordSeparator === sep.id ? "default" : "outline"}
                              onClick={() => setWordSeparator(sep.id)}
                            >
                              {sep.label}
                            </Button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-5 pt-1">
                        <label className="flex cursor-pointer items-center gap-2 text-sm">
                          <Checkbox
                            disabled={settingsLocked}
                            checked={capitalizeWords && preferences.includes("Uppercase")}
                            onCheckedChange={(checked) => {
                              const next = checked === true
                              setCapitalizeWords(next)
                              toggleCharacterType("Uppercase", next)
                            }}
                          />
                          <span>Capitalise words</span>
                        </label>
                        <label className="flex cursor-pointer items-center gap-2 text-sm">
                          <Checkbox
                            disabled={settingsLocked}
                            checked={includeNumber && preferences.includes("Numbers")}
                            onCheckedChange={(checked) => {
                              const next = checked === true
                              setIncludeNumber(next)
                              toggleCharacterType("Numbers", next)
                            }}
                          />
                          <span>Include a random number in the middle</span>
                        </label>
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* 2. Customise length (available for ALL styles: exact length for Super Secure, min total length for Memorable & Pronounceable) */}
            <div className={`rounded-xl border ${!isCustom ? "opacity-85" : ""}`}>
              <button
                type="button"
                onClick={() => toggleSection("length")}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {passwordMode === "random" ? "Customise length" : "Customise minimum length"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {passwordMode === "random"
                      ? "8–128 characters (16+ recommended for all standards)"
                      : "Minimum total length (8–128 chars — adds extra words or syllables if needed)"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="shrink-0 tabular-nums">
                    {passwordMode === "random" ? `${length} chars` : `Min ${length} chars`}
                  </Badge>
                  {openSections.length ? <ChevronUpIcon className="size-4 text-muted-foreground" /> : <ChevronDownIcon className="size-4 text-muted-foreground" />}
                </div>
              </button>
              {openSections.length ? (
                <div className={`grid gap-3 border-t p-4 ${settingsLocked ? "pointer-events-none opacity-65" : ""}`}>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="length">
                      {passwordMode === "random" ? "Length" : "Minimum total length"}
                    </Label>
                    <span className="text-sm tabular-nums">{length}</span>
                  </div>
                  <Slider
                    id="length"
                    min={8}
                    max={128}
                    step={1}
                    disabled={settingsLocked}
                    value={[length]}
                    onValueChange={(value) => setLength(value[0] ?? 16)}
                  />
                  <p className="text-xs text-muted-foreground">
                    {passwordMode === "random"
                      ? `Longer passwords are harder to reverse. ${recommendedSettingsSource.summary}`
                      : `If your selected ${passwordMode === "memorable" ? "words" : "syllables"} are shorter than ${length} characters, StablePass adds extra ones automatically.`}
                  </p>
                </div>
              ) : null}
            </div>

            {/* 3. Customise character types & minimums (available for ALL styles!) */}
            <div className={`rounded-xl border ${showInvalid && missingTypes ? "ring-2 ring-destructive/50" : ""} ${!isCustom ? "opacity-85" : ""}`}>
              <button
                type="button"
                onClick={() => toggleSection("characters")}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <p className={`text-sm font-medium ${showInvalid && missingTypes ? "field-invalid" : ""}`}>
                    Customise character types &amp; minimums
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {passwordMode === "random"
                      ? "Lowercase, Uppercase, Symbols, Numbers & ambiguous filter"
                      : "Control uppercase, lowercase, numbers, symbol minimums & ambiguous filter on your passphrase"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={missingTypes ? "destructive" : "outline"} className="shrink-0">
                    {preferences.length}/4 types
                  </Badge>
                  {openSections.characters ? <ChevronUpIcon className="size-4 text-muted-foreground" /> : <ChevronDownIcon className="size-4 text-muted-foreground" />}
                </div>
              </button>
              {openSections.characters ? (
                <div className={`grid gap-3 border-t p-4 ${settingsLocked ? "pointer-events-none opacity-65" : ""}`}>
                    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                      {characterOptions.map((option) => {
                        const enabled = preferences.includes(option.id)
                        return (
                          <div
                            key={option.id}
                            className={`grid min-w-0 gap-2.5 rounded-xl border p-3 transition-colors ${
                              enabled ? "bg-card" : "bg-muted/30 opacity-75"
                            }`}
                          >
                            <label className="flex cursor-pointer items-center justify-between gap-2">
                              <span className="flex items-center gap-2 text-sm font-medium">
                                <Checkbox
                                  disabled={settingsLocked}
                                  checked={enabled}
                                  onCheckedChange={(checked) => toggleCharacterType(option.id, checked === true)}
                                  aria-label={`Include ${option.label}`}
                                />
                                <span>
                                  {option.label}{" "}
                                  <span className="font-mono text-xs font-normal text-muted-foreground">
                                    ({option.example})
                                  </span>
                                </span>
                              </span>
                              <span className="text-xs text-muted-foreground">Min</span>
                            </label>
                            <NumberStepper
                              id={`min-${option.id}`}
                              min={0}
                              max={length}
                              disabled={settingsLocked || !enabled}
                              increaseLabel={`Increase minimum ${option.label.toLowerCase()}`}
                              decreaseLabel={`Decrease minimum ${option.label.toLowerCase()}`}
                              value={minimums[option.id]}
                              onChange={(value) =>
                                setMinimums((current) => ({
                                  ...current,
                                  [option.id]: value,
                                }))
                              }
                            />
                          </div>
                        )
                      })}
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                      <Checkbox
                        disabled={settingsLocked}
                        checked={excludeAmbiguous}
                        onCheckedChange={(checked) => setExcludeAmbiguous(checked === true)}
                      />
                      <span>
                        Exclude ambiguous characters (<span className="font-mono text-xs">0/O, 1/l/I, |</span>)
                      </span>
                    </label>
                  </div>
                ) : null}
              </div>

            {/* 4. Compliance & quality targets */}
            <div className={`rounded-xl border ${!isCustom ? "opacity-85" : ""}`}>
              <button
                type="button"
                onClick={() => toggleSection("compliance")}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">Compliance &amp; quality targets</p>
                  <p className="text-xs text-muted-foreground">Choose which standards, pattern checks &amp; guessing-time goals to enforce</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="shrink-0">
                    {selectedTargets.length}/{COMPLIANCE_TARGETS.length} targets
                  </Badge>
                  {openSections.compliance ? <ChevronUpIcon className="size-4 text-muted-foreground" /> : <ChevronDownIcon className="size-4 text-muted-foreground" />}
                </div>
              </button>
              {openSections.compliance ? (
                <div className={`grid gap-2 border-t p-4 sm:grid-cols-2 ${settingsLocked ? "pointer-events-none opacity-65" : ""}`}>
                  {COMPLIANCE_TARGETS.map((target) => {
                    const checked = selectedTargets.includes(target.id)
                    return (
                      <label
                        key={target.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition-colors ${
                          checked ? "border-emerald-600/30 bg-emerald-500/5" : "bg-card hover:bg-muted/40"
                        }`}
                      >
                        <Checkbox
                          disabled={settingsLocked}
                          checked={checked}
                          onCheckedChange={(value) => toggleTarget(target.id, value === true)}
                          className="mt-0.5"
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">{target.label}</span>
                          <span className="block text-xs text-muted-foreground">{target.detail}</span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              ) : null}
            </div>

            {/* 5. Customise rainbow-table search & hash types */}
            <div className={`rounded-xl border ${showInvalid && (missingHashTypes || missingLookupSites) ? "ring-2 ring-destructive/50" : ""} ${!isCustom ? "opacity-85" : ""}`}>
              <button
                type="button"
                onClick={() => toggleSection("lookup")}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">Customise rainbow-table search &amp; hash types</p>
                  <p className="text-xs text-muted-foreground">Choose hash algorithms, public lookup sources, and Fast vs Complete mode</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={missingHashTypes || missingLookupSites ? "destructive" : "outline"} className="shrink-0">
                    {hashScope === "common" ? "Common" : hashScope === "all" ? "All" : `${selectedHashTypes.length} hashes`} · {selectedLookupSites.length}/{lookupSites.length} sites
                  </Badge>
                  {openSections.lookup ? <ChevronUpIcon className="size-4 text-muted-foreground" /> : <ChevronDownIcon className="size-4 text-muted-foreground" />}
                </div>
              </button>
              {openSections.lookup ? (
                <div className={`border-t p-4 ${settingsLocked ? "pointer-events-none opacity-65" : ""}`}>
                  <LookupSettings
                    hashTypes={hashTypes}
                    lookupSites={lookupSites}
                    hashScope={hashScope}
                    selectedHashTypes={selectedHashTypes}
                    selectedLookupSites={selectedLookupSites}
                    lookupMode={lookupMode}
                    disabled={settingsLocked}
                    hashTypesInvalid={showInvalid && missingHashTypes}
                    lookupSitesInvalid={showInvalid && missingLookupSites}
                    onHashScopeChange={(value) => {
                      setHashScope(value)
                      if (value === "specific" && selectedHashTypes.length === 0) {
                        setSelectedHashTypes(commonHashTypes)
                      }
                    }}
                    onSelectedHashTypesChange={setSelectedHashTypes}
                    onSelectedLookupSitesChange={updateSelectedLookupSites}
                    onLookupModeChange={setLookupMode}
                  />
                </div>
              ) : null}
            </div>
          </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={yamlOpen} onOpenChange={setYamlOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileCode2Icon className="size-4 text-primary" />
              Paste YAML Configuration
            </DialogTitle>
            <DialogDescription>
              Paste a StablePass YAML config below (or load your current config to edit it directly) to apply those
              password generation settings.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={pasteYamlFromClipboard}>
                <ClipboardPasteIcon className="size-3.5" />
                Paste from clipboard
              </Button>
              <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={loadCurrentYamlIntoEditor}>
                <FileCode2Icon className="size-3.5" />
                Load current YAML
              </Button>
            </div>
            <textarea
              value={yamlDraft}
              onChange={(event) => {
                setYamlDraft(event.target.value)
                if (yamlError) setYamlError("")
              }}
              rows={13}
              spellCheck={false}
              placeholder={`# StablePass Password Generation Config\npreset: custom\nstyle:\n  mode: random\n  length: 20\ncharacters:\n  types: [Lowercase, Uppercase, Symbols, Numbers]\ncompliance:\n  targets: [nist, owasp, cisa, ncsc, patterns]`}
              className="w-full resize-y rounded-xl border border-input bg-muted/20 px-3 py-2.5 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
            />
            {yamlError ? (
              <Alert variant="destructive">
                <ShieldAlertIcon />
                <AlertTitle>Invalid YAML configuration</AlertTitle>
                <AlertDescription>{yamlError}</AlertDescription>
              </Alert>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setYamlOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={applyPastedYaml}>
              Apply YAML
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
        idPrefix="generate"
      />
    </div>
  )
}
