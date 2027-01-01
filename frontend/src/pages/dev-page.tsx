import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  BookOpenIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClipboardCheckIcon,
  Code2Icon,
  CopyIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  FileJsonIcon,
  GaugeIcon,
  Loader2Icon,
  LockIcon,
  PlayIcon,
  SearchIcon,
  ServerIcon,
  ShieldCheckIcon,
  SparklesIcon,
  ZapIcon,
} from "lucide-react"
import { toast } from "sonner"

import { ComplianceBodyLogo, ComplianceRegionIcon } from "@/components/compliance-logos"
import { LookupSettings } from "@/components/lookup-settings"
import { NumberStepper } from "@/components/number-stepper"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import type { HashScope, LookupMode } from "@/lib/api"
import { useBootstrap } from "@/lib/bootstrap"
import {
  serializeGenerateConfigToYaml,
  VALID_TARGETS,
  type ComplianceTargetId,
  type PasswordMode,
  type PresetId,
  type WordSeparator,
} from "@/lib/generate-config"
import type { CharacterPreference } from "@/lib/password"

type DevEndpointId = "generate" | "check" | "analyse" | "compliance"
type CodeLang = "curl" | "js" | "python" | "yaml" | "url"
type GenSectionKey = "style" | "length" | "characters" | "compliance" | "lookup" | "response"

const ENDPOINTS: {
  id: DevEndpointId
  path: string
  methods: ("GET" | "POST")[]
  title: string
  summary: string
  speed: string
  icon: typeof SparklesIcon
}[] = [
  {
    id: "generate",
    path: "/dev/generate",
    methods: ["GET", "POST"],
    title: "Generate Password",
    summary: "Generate random, memorable, or pronounceable passwords with all 12 compliance presets, pattern checks & lookups.",
    speed: "~2ms local · ~180ms HIBP",
    icon: SparklesIcon,
  },
  {
    id: "check",
    path: "/dev/check",
    methods: ["POST", "GET"],
    title: "Check Leaked Password",
    summary: "Check whether a password appears in Have I Been Pwned or public reverse-hash rainbow tables.",
    speed: "~150ms HIBP · opt-in all",
    icon: SearchIcon,
  },
  {
    id: "analyse",
    path: "/dev/analyse",
    methods: ["POST", "GET"],
    title: "Analyse Password Strength",
    summary: "Run 48 local pattern checks, all 12 compliance standards, effective entropy, hashes & crack times.",
    speed: "~3ms (100% local)",
    icon: ShieldCheckIcon,
  },
  {
    id: "compliance",
    path: "/dev/compliance",
    methods: ["GET"],
    title: "Compliance & Pattern Catalog",
    summary: "Fetch structured JSON for all 12 industry standards, 7 pattern pillars, presets, hash types & lookup sites.",
    speed: "< 1ms (cacheable)",
    icon: ClipboardCheckIcon,
  },
]

const GENERAL_PRESETS: { id: PresetId; label: string; hint: string }[] = [
  { id: "maximum", label: "Maximum", hint: "20 chars · all 12" },
  { id: "balanced", label: "Balanced", hint: "4-word passphrase" },
  { id: "baseline", label: "Baseline", hint: "12-char random" },
  { id: "custom", label: "Custom", hint: "Full control" },
]

const COMPLIANCE_PRESETS: { id: PresetId; label: string }[] = [
  { id: "nist", label: "NIST" },
  { id: "owasp", label: "OWASP" },
  { id: "cisa", label: "CISA" },
  { id: "ncsc", label: "UK NCSC" },
  { id: "pcidss", label: "PCI DSS" },
  { id: "iso27001", label: "ISO 27001" },
  { id: "soc2", label: "SOC 2" },
  { id: "hipaa", label: "HIPAA" },
  { id: "cyberessentials", label: "Cyber Essentials" },
  { id: "cis", label: "CIS v8.1" },
  { id: "gdpr_nis2", label: "GDPR & NIS2" },
  { id: "bsi_anssi", label: "BSI & ANSSI" },
]

const PILLAR_FILTERS = [
  { id: "", label: "All 7 Pillars (48 checks)" },
  { id: "structural", label: "Structural & Policy Masks" },
  { id: "spatial", label: "Keyboard & Spatial Patterns" },
  { id: "mutations", label: "Word Mutations & Cracking Rules" },
  { id: "calendar", label: "Calendar, Seasonal & Personal" },
  { id: "contextual", label: "Contextual, Service & Default" },
  { id: "cultural", label: "Cultural, Personal & Multi-Word" },
  { id: "statistical", label: "Mathematical & Statistical" },
]

const CHAR_OPTIONS: { id: CharacterPreference; label: string; example: string }[] = [
  { id: "Lowercase", label: "Lowercase", example: "abc" },
  { id: "Uppercase", label: "Uppercase", example: "ABC" },
  { id: "Symbols", label: "Symbols", example: "!@#" },
  { id: "Numbers", label: "Numbers", example: "123" },
]

const SEPARATOR_OPTIONS: { id: WordSeparator; label: string }[] = [
  { id: "-", label: "Dash (-)" },
  { id: ".", label: "Dot (.)" },
  { id: "_", label: "Underscore (_)" },
  { id: "/", label: "Slash (/)" },
  { id: " ", label: "Space" },
  { id: "random", label: "Random" },
]

const TARGET_LABELS: Record<ComplianceTargetId, string> = {
  nist: "NIST SP 800-63B-4",
  owasp: "OWASP Auth & ASVS",
  cisa: "CISA",
  ncsc: "UK NCSC",
  pcidss: "PCI DSS v4.0.1",
  iso27001: "ISO/IEC 27001",
  soc2: "SOC 2",
  hipaa: "HIPAA",
  cyberessentials: "UK Cyber Essentials",
  cis: "CIS Controls v8.1",
  gdpr_nis2: "EU/UK GDPR & NIS2",
  bsi_anssi: "BSI & ANSSI",
  patterns: "7 Pattern Pillars (48)",
  guessing: "Guessing Time",
  overview: "Overview Metrics",
}

const ENDPOINT_SCHEMA_DOCS: Record<
  DevEndpointId,
  { name: string; type: string; defaultVal: string; desc: string }[]
> = {
  generate: [
    { name: "preset", type: "string", defaultVal: "maximum", desc: "maximum, balanced, baseline, custom, or any of the 12 compliance IDs." },
    { name: "mode", type: "string", defaultVal: "random", desc: "random (Super Secure), memorable (Passphrase), or pronounceable (Syllables)." },
    { name: "length", type: "integer (8–128)", defaultVal: "20", desc: "Exact length (random) or minimum length (memorable / pronounceable)." },
    { name: "types / min", type: "list / csv", defaultVal: "all 4 / 2,2,2,2", desc: "Enabled character classes and per-type minimum counts." },
    { name: "noAmbiguous", type: "boolean", defaultVal: "false", desc: "Exclude ambiguous characters (0, O, 1, l, I, |)." },
    { name: "words / sep / cap / num", type: "passphrase", defaultVal: "4 / - / true / true", desc: "Word/syllable count (3–8), separator (- . _ / space random), capitalisation & digits." },
    { name: "targets", type: "list / csv", defaultVal: "preset targets", desc: "Compliance & quality targets to enforce (all, none, or list of target IDs)." },
    { name: "lookup / sites / lookupMode", type: "lookup", defaultVal: "true / hibp / strict", desc: "lookup=false for ~2ms local generation; sites=hibp, all, or custom IDs; strict vs complete." },
    { name: "hashScope / hashes", type: "hashes", defaultVal: "common", desc: "common (5), all (13), or specific with list of hash IDs." },
    { name: "includeAnalysis / includeHashes / includeStorageHashes", type: "boolean", defaultVal: "true / true / false", desc: "Toggle full analysis, fast digests, and optional Argon2id/scrypt/PBKDF2/bcrypt hashes." },
  ],
  check: [
    { name: "password", type: "string", defaultVal: "required", desc: "Password to check (max 256 chars). Use POST JSON so it never appears in URL logs." },
    { name: "sites", type: "list / csv", defaultVal: "hibp", desc: "hibp (fast k-anonymity), all (all 7 sources), or custom site IDs." },
    { name: "lookupMode", type: "string", defaultVal: "strict", desc: "strict stops at first match; complete queries every selected source." },
    { name: "hashScope / hashes", type: "hashes", defaultVal: "common", desc: "common (5), all (13), or specific with selected hash IDs." },
    { name: "includeAnalysis / includeHashes / includeStorageHashes", type: "boolean", defaultVal: "true / true / false", desc: "Include local 48-check strength & 12-standard compliance analysis and hashes." },
  ],
  analyse: [
    { name: "password", type: "string", defaultVal: "required", desc: "Password evaluated 100% locally (~3ms). Alias: /dev/analyze." },
    { name: "salt / pepper", type: "string", defaultVal: '""', desc: "Optional salt & pepper (max 256 chars each) for salted/peppered hash & HMAC variants." },
    { name: "includeHashes", type: "boolean", defaultVal: "true", desc: "Include all 13 fast cryptographic digests (MD5 through BLAKE2b & NTLM)." },
    { name: "includeStorageHashes", type: "boolean", defaultVal: "false", desc: "Compute sample Argon2id, scrypt, PBKDF2-HMAC-SHA256, and bcrypt hashes." },
  ],
  compliance: [
    { name: "standard", type: "string", defaultVal: "all", desc: "Optional filter by standard ID (nist, owasp, cisa, ncsc, pcidss, iso27001, soc2, hipaa, cyberessentials, cis, gdpr_nis2, bsi_anssi)." },
    { name: "pillar", type: "string", defaultVal: "all", desc: "Optional filter by pattern pillar ID or number (structural, spatial, mutations, calendar, contextual, cultural, statistical, or 1–7)." },
  ],
}

function MethodPill({ method }: { method: "GET" | "POST" }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide ${
        method === "GET"
          ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
          : "border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300"
      }`}
    >
      {method}
    </span>
  )
}

function HighlightedJson({ json }: { json: string }) {
  const tokens = useMemo(() => {
    const regex = /("(?:\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g
    const parts: { text: string; cls: string }[] = []
    let last = 0
    let match: RegExpExecArray | null
    while ((match = regex.exec(json)) !== null) {
      if (match.index > last) {
        parts.push({ text: json.slice(last, match.index), cls: "text-teal-200/60" })
      }
      const value = match[0]
      let cls = "text-amber-300"
      if (value.startsWith('"')) {
        cls = value.endsWith(":") ? "text-teal-300" : "text-emerald-300"
      } else if (value === "true" || value === "false") {
        cls = "text-violet-300"
      } else if (value === "null") {
        cls = "text-rose-300"
      }
      parts.push({ text: value, cls })
      last = regex.lastIndex
    }
    if (last < json.length) {
      parts.push({ text: json.slice(last), cls: "text-teal-200/60" })
    }
    return parts
  }, [json])

  return (
    <>
      {tokens.map((part, index) => (
        <span key={index} className={part.cls}>
          {part.text}
        </span>
      ))}
    </>
  )
}

export function DevPage() {
  const { hashTypes, lookupSites } = useBootstrap()
  const origin = typeof window !== "undefined" ? window.location.origin : "https://stablepass.com"
  const [openEndpoint, setOpenEndpoint] = useState<DevEndpointId>("generate")
  const [codeLang, setCodeLang] = useState<CodeLang>("curl")
  const [copiedKey, setCopiedKey] = useState<string>("")
  const [schemaOpen, setSchemaOpen] = useState<Record<DevEndpointId, boolean>>({
    generate: false,
    check: false,
    analyse: false,
    compliance: false,
  })
  const [genSections, setGenSections] = useState<Record<GenSectionKey, boolean>>({
    style: false,
    length: false,
    characters: false,
    compliance: false,
    lookup: false,
    response: false,
  })

  const commonHashTypes = useMemo(() => hashTypes.filter((h) => h.common).map((h) => h.id), [hashTypes])
  const allSiteIds = useMemo(() => lookupSites.map((s) => s.id), [lookupSites])

  // === /dev/generate state (100% parity with GeneratePage) ===
  const [genMethod, setGenMethod] = useState<"GET" | "POST">("GET")
  const [genPreset, setGenPreset] = useState<PresetId>("maximum")
  const [genMode, setGenMode] = useState<PasswordMode>("random")
  const [genLength, setGenLength] = useState(20)
  const [genPrefs, setGenPrefs] = useState<CharacterPreference[]>(["Lowercase", "Uppercase", "Symbols", "Numbers"])
  const [genMins, setGenMins] = useState<Record<CharacterPreference, number>>({
    Lowercase: 2,
    Uppercase: 2,
    Symbols: 2,
    Numbers: 2,
  })
  const [genNoAmbiguous, setGenNoAmbiguous] = useState(false)
  const [genWords, setGenWords] = useState(4)
  const [genSep, setGenSep] = useState<WordSeparator>("-")
  const [genCap, setGenCap] = useState(true)
  const [genNum, setGenNum] = useState(true)
  const [genTargets, setGenTargets] = useState<ComplianceTargetId[]>([...VALID_TARGETS])
  const [genDoLookup, setGenDoLookup] = useState(true)
  const [genHashScope, setGenHashScope] = useState<HashScope>("common")
  const [genSelectedHashes, setGenSelectedHashes] = useState<string[]>([])
  const [genSelectedSites, setGenSelectedSites] = useState<string[]>(["hibp"])
  const [genLookupMode, setGenLookupMode] = useState<LookupMode>("strict")
  const [genIncludeAnalysis, setGenIncludeAnalysis] = useState(true)
  const [genIncludeHashes, setGenIncludeHashes] = useState(true)
  const [genIncludeStorageHashes, setGenIncludeStorageHashes] = useState(false)

  // === /dev/check state (100% parity with CheckPage) ===
  const [checkMethod, setCheckMethod] = useState<"POST" | "GET">("POST")
  const [checkPassword, setCheckPassword] = useState("sunshine")
  const [checkVisible, setCheckVisible] = useState(false)
  const [checkHashScope, setCheckHashScope] = useState<HashScope>("common")
  const [checkSelectedHashes, setCheckSelectedHashes] = useState<string[]>([])
  const [checkSelectedSites, setCheckSelectedSites] = useState<string[]>(["hibp"])
  const [checkLookupMode, setCheckLookupMode] = useState<LookupMode>("strict")
  const [checkIncludeAnalysis, setCheckIncludeAnalysis] = useState(true)
  const [checkIncludeHashes, setCheckIncludeHashes] = useState(true)
  const [checkIncludeStorageHashes, setCheckIncludeStorageHashes] = useState(false)

  // === /dev/analyse state (100% parity with AnalyzePage) ===
  const [analyseMethod, setAnalyseMethod] = useState<"POST" | "GET">("POST")
  const [analysePassword, setAnalysePassword] = useState("Spring2026!")
  const [analyseVisible, setAnalyseVisible] = useState(false)
  const [analyseSalt, setAnalyseSalt] = useState("")
  const [analysePepper, setAnalysePepper] = useState("")
  const [analyseIncludeHashes, setAnalyseIncludeHashes] = useState(true)
  const [analyseIncludeStorageHashes, setAnalyseIncludeStorageHashes] = useState(false)

  // === /dev/compliance state ===
  const [compStandard, setCompStandard] = useState("")
  const [compPillar, setCompPillar] = useState("")

  // === Live Response state per endpoint ===
  const [running, setRunning] = useState(false)
  const [responses, setResponses] = useState<
    Partial<Record<DevEndpointId, { status: number; ms: number; cacheControl: string; json: string }>>
  >({})

  function applyDevPreset(preset: PresetId) {
    setGenPreset(preset)
    if (preset === "custom") {
      setGenSections((cur) => ({ ...cur, style: true, length: true }))
      return
    }
    if (preset === "maximum") {
      setGenMode("random")
      setGenLength(20)
      setGenPrefs(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setGenMins({ Lowercase: 2, Uppercase: 2, Symbols: 2, Numbers: 2 })
      setGenNoAmbiguous(false)
      setGenTargets([...VALID_TARGETS])
    } else if (preset === "balanced") {
      setGenMode("memorable")
      setGenLength(16)
      setGenWords(4)
      setGenSep("-")
      setGenCap(true)
      setGenNum(true)
      setGenPrefs(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setGenMins({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setGenNoAmbiguous(false)
      setGenTargets([...VALID_TARGETS])
    } else if (preset === "baseline") {
      setGenMode("random")
      setGenLength(12)
      setGenPrefs(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setGenMins({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setGenNoAmbiguous(false)
      setGenTargets(["patterns"])
    } else if (preset === "ncsc") {
      setGenMode("memorable")
      setGenLength(16)
      setGenWords(4)
      setGenSep("-")
      setGenCap(true)
      setGenNum(true)
      setGenPrefs(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setGenMins({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setGenNoAmbiguous(false)
      setGenTargets(["ncsc"])
    } else if (preset === "cyberessentials") {
      setGenMode("memorable")
      setGenLength(15)
      setGenWords(3)
      setGenSep("-")
      setGenCap(true)
      setGenNum(true)
      setGenPrefs(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setGenMins({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setGenNoAmbiguous(false)
      setGenTargets(["cyberessentials"])
    } else if (preset === "pcidss") {
      setGenMode("random")
      setGenLength(12)
      setGenPrefs(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setGenMins({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 2 })
      setGenNoAmbiguous(false)
      setGenTargets(["pcidss"])
    } else if (preset === "iso27001" || preset === "soc2" || preset === "hipaa" || preset === "cis") {
      setGenMode("random")
      setGenLength(14)
      setGenPrefs(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setGenMins({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setGenNoAmbiguous(false)
      setGenTargets([preset])
    } else if (preset === "nist" || preset === "owasp" || preset === "gdpr_nis2") {
      setGenMode("random")
      setGenLength(15)
      setGenPrefs(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setGenMins({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setGenNoAmbiguous(false)
      setGenTargets([preset])
    } else {
      // cisa, bsi_anssi
      setGenMode("random")
      setGenLength(16)
      setGenPrefs(["Lowercase", "Uppercase", "Symbols", "Numbers"])
      setGenMins({ Lowercase: 1, Uppercase: 1, Symbols: 1, Numbers: 1 })
      setGenNoAmbiguous(false)
      setGenTargets([preset])
    }
  }

  function markCustom() {
    if (genPreset !== "custom") setGenPreset("custom")
  }

  function toggleGenPref(pref: CharacterPreference, checked: boolean) {
    markCustom()
    if (pref === "Uppercase") setGenCap(checked)
    if (pref === "Numbers") setGenNum(checked)
    setGenPrefs((cur) => {
      const next = checked ? (cur.includes(pref) ? cur : [...cur, pref]) : cur.filter((p) => p !== pref)
      return next.length ? next : cur
    })
  }

  function toggleGenTarget(id: ComplianceTargetId, checked: boolean) {
    markCustom()
    setGenTargets((cur) => (checked ? (cur.includes(id) ? cur : [...cur, id]) : cur.filter((t) => t !== id)))
  }

  function toggleGenSection(key: GenSectionKey) {
    setGenSections((cur) => ({ ...cur, [key]: !cur[key] }))
  }

  const requestSpec = useMemo(() => {
    if (openEndpoint === "generate") {
      const params = new URLSearchParams()
      params.set("preset", genPreset)
      const body: Record<string, unknown> = { preset: genPreset }

      if (genPreset === "custom") {
        params.set("mode", genMode)
        params.set("length", String(genLength))
        if (genPrefs.length) params.set("types", genPrefs.join(","))
        params.set("min", `${genMins.Lowercase},${genMins.Uppercase},${genMins.Symbols},${genMins.Numbers}`)
        if (genNoAmbiguous) params.set("noAmbiguous", "true")
        if (genMode !== "random") {
          params.set("words", String(genWords))
          params.set("sep", genSep === " " ? "space" : genSep)
          params.set("cap", String(genCap))
          params.set("num", String(genNum))
        }
        params.set("targets", genTargets.length ? genTargets.join(",") : "none")

        body.mode = genMode
        body.length = genLength
        body.types = genPrefs
        body.min = { ...genMins }
        if (genNoAmbiguous) body.noAmbiguous = true
        if (genMode !== "random") {
          body.words = genWords
          body.sep = genSep === " " ? "space" : genSep
          body.cap = genCap
          body.num = genNum
        }
        body.targets = genTargets
      }

      if (!genDoLookup) {
        params.set("lookup", "false")
        body.lookup = false
      } else {
        body.lookup = true
        const effectiveSites = genSelectedSites.length ? genSelectedSites : ["hibp"]
        const isAllSites = allSiteIds.length > 0 && effectiveSites.length === allSiteIds.length
        if (isAllSites) {
          params.set("sites", "all")
          body.sites = "all"
        } else if (!(effectiveSites.length === 1 && effectiveSites[0] === "hibp")) {
          params.set("sites", effectiveSites.join(","))
          body.sites = effectiveSites
        } else {
          body.sites = ["hibp"]
        }
        if (genLookupMode !== "strict") {
          params.set("lookupMode", genLookupMode)
          body.lookupMode = genLookupMode
        }
        if (genHashScope !== "common") {
          params.set("hashScope", genHashScope)
          body.hashScope = genHashScope
          if (genHashScope === "specific") {
            const hs = genSelectedHashes.length ? genSelectedHashes : commonHashTypes
            params.set("hashes", hs.join(","))
            body.hashes = hs
          }
        }
      }

      if (!genIncludeAnalysis) {
        params.set("includeAnalysis", "false")
        body.includeAnalysis = false
      }
      if (!genIncludeHashes) {
        params.set("includeHashes", "false")
        body.includeHashes = false
      }
      if (genIncludeStorageHashes) {
        params.set("includeStorageHashes", "true")
        body.includeStorageHashes = true
      }

      const qs = params.toString()
      return {
        method: genMethod,
        path: `/dev/generate${genMethod === "GET" && qs ? `?${qs}` : ""}`,
        directGetUrl: `${origin}/dev/generate${qs ? `?${qs}` : ""}`,
        fullUrl: `${origin}/dev/generate${genMethod === "GET" && qs ? `?${qs}` : ""}`,
        body: genMethod === "POST" ? body : null,
      }
    }

    if (openEndpoint === "check") {
      const params = new URLSearchParams()
      params.set("password", checkPassword)
      const body: Record<string, unknown> = { password: checkPassword }

      const effectiveSites = checkSelectedSites.length ? checkSelectedSites : ["hibp"]
      const isAllSites = allSiteIds.length > 0 && effectiveSites.length === allSiteIds.length
      if (isAllSites) {
        params.set("sites", "all")
        body.sites = "all"
      } else if (!(effectiveSites.length === 1 && effectiveSites[0] === "hibp")) {
        params.set("sites", effectiveSites.join(","))
        body.sites = effectiveSites
      } else {
        body.sites = ["hibp"]
      }

      if (checkLookupMode !== "strict") {
        params.set("lookupMode", checkLookupMode)
        body.lookupMode = checkLookupMode
      }
      if (checkHashScope !== "common") {
        params.set("hashScope", checkHashScope)
        body.hashScope = checkHashScope
        if (checkHashScope === "specific") {
          const hs = checkSelectedHashes.length ? checkSelectedHashes : commonHashTypes
          params.set("hashes", hs.join(","))
          body.hashes = hs
        }
      }
      if (!checkIncludeAnalysis) {
        params.set("includeAnalysis", "false")
        body.includeAnalysis = false
      }
      if (!checkIncludeHashes) {
        params.set("includeHashes", "false")
        body.includeHashes = false
      }
      if (checkIncludeStorageHashes) {
        params.set("includeStorageHashes", "true")
        body.includeStorageHashes = true
      }

      const qs = params.toString()
      return {
        method: checkMethod,
        path: `/dev/check${checkMethod === "GET" ? `?${qs}` : ""}`,
        directGetUrl: checkMethod === "GET" ? `${origin}/dev/check?${qs}` : null,
        fullUrl: `${origin}/dev/check${checkMethod === "GET" ? `?${qs}` : ""}`,
        body: checkMethod === "POST" ? body : null,
      }
    }

    if (openEndpoint === "analyse") {
      const params = new URLSearchParams()
      params.set("password", analysePassword)
      const body: Record<string, unknown> = { password: analysePassword }

      if (analyseSalt) {
        params.set("salt", analyseSalt)
        body.salt = analyseSalt
      }
      if (analysePepper) {
        params.set("pepper", analysePepper)
        body.pepper = analysePepper
      }
      if (!analyseIncludeHashes) {
        params.set("includeHashes", "false")
        body.includeHashes = false
      }
      if (analyseIncludeStorageHashes) {
        params.set("includeStorageHashes", "true")
        body.includeStorageHashes = true
      }

      const qs = params.toString()
      return {
        method: analyseMethod,
        path: `/dev/analyse${analyseMethod === "GET" ? `?${qs}` : ""}`,
        directGetUrl: analyseMethod === "GET" ? `${origin}/dev/analyse?${qs}` : null,
        fullUrl: `${origin}/dev/analyse${analyseMethod === "GET" ? `?${qs}` : ""}`,
        body: analyseMethod === "POST" ? body : null,
      }
    }

    const params = new URLSearchParams()
    if (compStandard) params.set("standard", compStandard)
    if (compPillar) params.set("pillar", compPillar)
    const qs = params.toString()
    return {
      method: "GET" as const,
      path: `/dev/compliance${qs ? `?${qs}` : ""}`,
      directGetUrl: `${origin}/dev/compliance${qs ? `?${qs}` : ""}`,
      fullUrl: `${origin}/dev/compliance${qs ? `?${qs}` : ""}`,
      body: null,
    }
  }, [
    openEndpoint,
    origin,
    allSiteIds,
    commonHashTypes,
    genMethod,
    genPreset,
    genMode,
    genLength,
    genPrefs,
    genMins,
    genNoAmbiguous,
    genWords,
    genSep,
    genCap,
    genNum,
    genTargets,
    genDoLookup,
    genHashScope,
    genSelectedHashes,
    genSelectedSites,
    genLookupMode,
    genIncludeAnalysis,
    genIncludeHashes,
    genIncludeStorageHashes,
    checkMethod,
    checkPassword,
    checkHashScope,
    checkSelectedHashes,
    checkSelectedSites,
    checkLookupMode,
    checkIncludeAnalysis,
    checkIncludeHashes,
    checkIncludeStorageHashes,
    analyseMethod,
    analysePassword,
    analyseSalt,
    analysePepper,
    analyseIncludeHashes,
    analyseIncludeStorageHashes,
    compStandard,
    compPillar,
  ])

  const codeSnippets = useMemo(() => {
    const jsonBody = requestSpec.body ? JSON.stringify(requestSpec.body, null, 2) : ""
    const singleLineBody = requestSpec.body ? JSON.stringify(requestSpec.body) : ""

    const curl =
      requestSpec.method === "GET"
        ? `curl -s "${requestSpec.fullUrl}"`
        : `curl -s -X POST "${requestSpec.fullUrl}" \\\n  -H "Content-Type: application/json" \\\n  -d '${singleLineBody.replace(/'/g, "'\\''")}'`

    const js =
      requestSpec.method === "GET"
        ? `const res = await fetch("${requestSpec.fullUrl}")\nconst data = await res.json()\nconsole.log(data)`
        : `const res = await fetch("${requestSpec.fullUrl}", {\n  method: "POST",\n  headers: { "Content-Type": "application/json" },\n  body: JSON.stringify(${jsonBody}),\n})\nconst data = await res.json()\nconsole.log(data)`

    const python =
      requestSpec.method === "GET"
        ? `import requests\n\nres = requests.get("${requestSpec.fullUrl}", timeout=15)\nprint(res.json())`
        : `import requests\n\npayload = ${jsonBody.replace(/\btrue\b/g, "True").replace(/\bfalse\b/g, "False")}\nres = requests.post("${requestSpec.fullUrl}", json=payload, timeout=15)\nprint(res.json())`

    const yaml = serializeGenerateConfigToYaml({
      preset: genPreset,
      mode: genMode,
      length: genLength,
      preferences: genPrefs,
      minimums: genMins,
      excludeAmbiguous: genNoAmbiguous,
      wordCount: genWords,
      wordSeparator: genSep,
      capitalizeWords: genCap,
      includeNumber: genNum,
      targets: genTargets,
      hashScope: genHashScope,
      hashTypes: genSelectedHashes,
      lookupMode: genLookupMode,
      lookupSites: genSelectedSites,
    })

    const url =
      requestSpec.directGetUrl ?? `${requestSpec.fullUrl}\n# JSON POST body:\n${jsonBody}`

    return { curl, js, python, yaml, url }
  }, [
    requestSpec,
    genPreset,
    genMode,
    genLength,
    genPrefs,
    genMins,
    genNoAmbiguous,
    genWords,
    genSep,
    genCap,
    genNum,
    genTargets,
    genHashScope,
    genSelectedHashes,
    genLookupMode,
    genSelectedSites,
  ])

  async function executeRequest() {
    setRunning(true)
    const targetEndpoint = openEndpoint
    const started = performance.now()
    try {
      const init: RequestInit = {
        method: requestSpec.method,
        headers: requestSpec.body
          ? { "Content-Type": "application/json", Accept: "application/json" }
          : { Accept: "application/json" },
        body: requestSpec.body ? JSON.stringify(requestSpec.body) : undefined,
      }
      const res = await fetch(requestSpec.path, init)
      const ms = Math.round(performance.now() - started)
      const data = await res.json()
      setResponses((cur) => ({
        ...cur,
        [targetEndpoint]: {
          status: res.status,
          ms,
          cacheControl: res.headers.get("cache-control") || "no-store",
          json: JSON.stringify(data, null, 2),
        },
      }))
    } catch (err) {
      const ms = Math.round(performance.now() - started)
      setResponses((cur) => ({
        ...cur,
        [targetEndpoint]: {
          status: 0,
          ms,
          cacheControl: "none",
          json: JSON.stringify(
            { ok: false, error: "NetworkError", message: err instanceof Error ? err.message : "Request failed" },
            null,
            2
          ),
        },
      }))
    } finally {
      setRunning(false)
    }
  }

  async function copyText(text: string, label: string, key: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      toast.success(`${label} copied`)
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? "" : cur)), 1800)
    } catch {
      toast.error("Could not access clipboard")
    }
  }

  const heroSampleJson = `{
  "ok": true,
  "endpoint": "/dev/generate",
  "password": "Q&+6yeF_8:3@JEEU!k4m",
  "strength": "Strong Password",
  "strong": true,
  "score": 100,
  "lookup": { "outcome": "clear" },
  "meta": { "durationMs": 148.2, "stored": false }
}`

  const activeResponse = responses[openEndpoint]
  const availableCodeTabs: [CodeLang, string][] =
    openEndpoint === "generate"
      ? [
          ["curl", "cURL"],
          ["js", "JavaScript"],
          ["python", "Python"],
          ["yaml", "YAML"],
          ["url", "URL"],
        ]
      : [
          ["curl", "cURL"],
          ["js", "JavaScript"],
          ["python", "Python"],
          ["url", "URL / Body"],
        ]

  const effectiveCodeLang: CodeLang =
    codeLang === "yaml" && openEndpoint !== "generate" ? "curl" : codeLang

  return (
    <div className="grid min-w-0 grid-cols-1 gap-8">
      {/* Branded Developer Hero */}
      <section className="animate-rise relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/[0.08] via-card to-emerald-500/[0.06] p-5 shadow-sm sm:p-7">
        <div className="grid min-w-0 items-center gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div className="grid min-w-0 gap-4">
            <div className="grid gap-2">
              <p className="text-sm font-medium text-primary">Developer API &amp; OpenAPI Explorer</p>
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                StablePass for Developers.
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Generate rainbow-table-safe passwords, screen leaked credentials, run 48 local weakness checks, and
                query all 12 compliance standards over fast, zero-storage JSON endpoints.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-background/85 px-3 py-2 text-xs shadow-2xs backdrop-blur-xs">
              <span className="rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary uppercase">
                Base URL
              </span>
              <code className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">{origin}</code>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 shrink-0 gap-1 px-2 text-xs"
                onClick={() => copyText(origin, "Base URL", "origin")}
              >
                {copiedKey === "origin" ? <CheckIcon className="size-3.5 text-emerald-600" /> : <CopyIcon className="size-3.5" />}
                {copiedKey === "origin" ? "Copied" : "Copy"}
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm" className="gap-1.5">
                <a href={`${origin}/dev/openapi.json`} target="_blank" rel="noopener noreferrer">
                  <FileJsonIcon className="size-4 text-primary" />
                  OpenAPI 3.1 Spec (/dev/openapi.json)
                  <ExternalLinkIcon className="size-3.5" />
                </a>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => copyText(`${origin}/dev/openapi.json`, "OpenAPI Spec URL", "openapi")}
              >
                {copiedKey === "openapi" ? <CheckIcon className="size-3.5 text-emerald-600" /> : <CopyIcon className="size-3.5" />}
                Copy Spec URL (Postman / Swagger)
              </Button>
            </div>
          </div>

          {/* Rounded StablePass-Themed Hero Terminal Preview */}
          <div className="min-w-0 overflow-hidden rounded-xl border border-teal-900/35 bg-[#0d1f24] shadow-md">
            <div className="flex items-center justify-between gap-2 border-b border-teal-900/40 bg-[#09171b] px-3.5 py-2">
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-rose-400/80" />
                <span className="size-2.5 rounded-full bg-amber-300/80" />
                <span className="size-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <span className="truncate font-mono text-[11px] text-teal-200/75">GET /dev/generate?preset=nist</span>
              <span className="shrink-0 rounded-md bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                200 OK
              </span>
            </div>
            <pre className="whitespace-pre-wrap break-words p-4 font-mono text-[11.5px] leading-relaxed">
              <code>
                <HighlightedJson json={heroSampleJson} />
              </code>
            </pre>
          </div>
        </div>
      </section>

      {/* Swagger-Style Expandable Endpoint Explorer */}
      <section className="grid min-w-0 gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Endpoints &amp; Interactive Explorer</h2>
            <p className="text-sm text-muted-foreground">
              Expand any endpoint to configure every option, execute a live request, inspect the JSON, and copy ready-to-run code.
            </p>
          </div>
          <Badge variant="outline" className="font-mono text-[11px]">
            OpenAPI 3.1.0 · 4 endpoints
          </Badge>
        </div>

        <div className="grid min-w-0 gap-3">
          {ENDPOINTS.map((ep) => {
            const isOpen = openEndpoint === ep.id
            const docs = ENDPOINT_SCHEMA_DOCS[ep.id]
            const isSchemaOpen = schemaOpen[ep.id]
            return (
              <div
                key={ep.id}
                className={`min-w-0 overflow-hidden rounded-2xl border transition-all ${
                  isOpen ? "border-primary/45 bg-card shadow-sm" : "bg-card/80 hover:border-primary/30"
                }`}
              >
                {/* Swagger-style Endpoint Header Bar */}
                <button
                  type="button"
                  onClick={() => setOpenEndpoint(ep.id)}
                  className={`flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors sm:px-5 ${
                    isOpen ? "border-b bg-primary/[0.04]" : "hover:bg-muted/30"
                  }`}
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                    <span
                      className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg border ${
                        isOpen
                          ? "border-primary/30 bg-primary text-primary-foreground"
                          : "border-border bg-muted/50 text-primary"
                      }`}
                    >
                      <ep.icon className="size-4" />
                    </span>
                    <div className="flex items-center gap-1">
                      {ep.methods.map((m) => (
                        <MethodPill key={m} method={m} />
                      ))}
                    </div>
                    <code className="font-mono text-sm font-semibold text-foreground">{ep.path}</code>
                    <span className="hidden text-xs text-muted-foreground md:inline">{ep.title}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="hidden items-center gap-1 font-mono text-[10.5px] font-medium text-primary sm:inline-flex">
                      <ZapIcon className="size-3" />
                      {ep.speed}
                    </span>
                    {isOpen ? (
                      <ChevronUpIcon className="size-4 text-primary" />
                    ) : (
                      <ChevronDownIcon className="size-4 text-muted-foreground" />
                    )}
                  </div>
                </button>

                {/* Expanded Interactive Studio */}
                {isOpen ? (
                  <div className="grid min-w-0 gap-5 p-4 sm:p-5">
                    <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">{ep.summary}</p>

                    <div className="grid min-w-0 grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                      {/* LEFT: Full Native StablePass Parameter Builder */}
                      <div className="grid min-w-0 gap-4 rounded-xl border bg-muted/15 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold tracking-wide text-foreground uppercase">
                            Parameters
                          </span>
                          {ep.id !== "compliance" ? (
                            <div className="inline-flex rounded-lg border bg-background p-0.5">
                              {(ep.id === "generate" ? (["GET", "POST"] as const) : (["POST", "GET"] as const)).map((m) => {
                                const cur = ep.id === "generate" ? genMethod : ep.id === "check" ? checkMethod : analyseMethod
                                return (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => {
                                      if (ep.id === "generate") setGenMethod(m)
                                      else if (ep.id === "check") setCheckMethod(m)
                                      else setAnalyseMethod(m)
                                    }}
                                    className={`rounded-md px-2.5 py-0.5 font-mono text-[11px] font-semibold transition-colors ${
                                      cur === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                                    }`}
                                  >
                                    {m}
                                  </button>
                                )
                              })}
                            </div>
                          ) : null}
                        </div>

                        {/* ==== 1. /dev/generate — 100% parity with /generate ==== */}
                        {ep.id === "generate" ? (
                          <div className="grid min-w-0 gap-3.5">
                            {/* Quick Presets (No ugly select!) */}
                            <div className="grid gap-2">
                              <Label className="text-xs font-medium">Quick Presets</Label>
                              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                                {GENERAL_PRESETS.map((p) => {
                                  const active = genPreset === p.id
                                  return (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => applyDevPreset(p.id)}
                                      className={`grid gap-0.5 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                                        active
                                          ? "border-primary bg-primary/10 ring-1 ring-primary"
                                          : "bg-background hover:bg-muted/50"
                                      }`}
                                    >
                                      <span className="text-xs font-semibold text-foreground">{p.label}</span>
                                      <span className="text-[10px] text-muted-foreground">{p.hint}</span>
                                    </button>
                                  )
                                })}
                              </div>
                            </div>

                            {/* Single-Standard Compliance Presets with Official Square Logos */}
                            <div className="grid gap-2">
                              <Label className="text-xs font-medium">Single-Standard Compliance Presets (All 12)</Label>
                              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                                {COMPLIANCE_PRESETS.map((p) => {
                                  const active = genPreset === p.id
                                  return (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => applyDevPreset(p.id)}
                                      className={`flex min-w-0 items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs font-medium transition-colors ${
                                        active
                                          ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                                          : "bg-background text-foreground hover:bg-muted/50"
                                      }`}
                                    >
                                      <span className="flex min-w-0 items-center gap-1.5">
                                        <ComplianceBodyLogo id={p.id} size="xs" />
                                        <span className="truncate text-[11px]">{p.label}</span>
                                      </span>
                                      <ComplianceRegionIcon id={p.id} />
                                    </button>
                                  )
                                })}
                              </div>
                            </div>

                            {/* Collapsible Option Sections matching /generate 1:1 */}
                            <div className="grid gap-2">
                              {/* Section A: Style & Passphrase */}
                              <div className="overflow-hidden rounded-xl border bg-background">
                                <button
                                  type="button"
                                  onClick={() => toggleGenSection("style")}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-medium hover:bg-muted/30"
                                >
                                  <span>Password style</span>
                                  <span className="flex items-center gap-1.5">
                                    <Badge variant="outline" className="text-[10px] capitalize">
                                      {genMode}
                                    </Badge>
                                    {genSections.style ? <ChevronUpIcon className="size-3.5" /> : <ChevronDownIcon className="size-3.5" />}
                                  </span>
                                </button>
                                {genSections.style ? (
                                  <div className="grid gap-3 border-t p-3 text-xs">
                                    <div className="grid grid-cols-3 gap-1 rounded-lg border bg-muted/30 p-1">
                                      {(
                                        [
                                          ["random", "Super Secure"],
                                          ["memorable", "Memorable"],
                                          ["pronounceable", "Pronounceable"],
                                        ] as [PasswordMode, string][]
                                      ).map(([m, label]) => (
                                        <button
                                          key={m}
                                          type="button"
                                          onClick={() => {
                                            markCustom()
                                            setGenMode(m)
                                          }}
                                          className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors ${
                                            genMode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                                          }`}
                                        >
                                          {label}
                                        </button>
                                      ))}
                                    </div>
                                    {genMode !== "random" ? (
                                      <div className="grid gap-3">
                                        <div className="grid gap-1.5">
                                          <div className="flex items-center justify-between">
                                            <span className="text-muted-foreground">
                                              {genMode === "memorable" ? "Word count" : "Syllable chunks"}
                                            </span>
                                            <Badge variant="secondary" className="font-mono text-[10px]">
                                              {genWords}
                                            </Badge>
                                          </div>
                                          <Slider
                                            min={3}
                                            max={genMode === "memorable" ? 8 : 7}
                                            step={1}
                                            value={[genWords]}
                                            onValueChange={(v) => {
                                              markCustom()
                                              setGenWords(v[0])
                                            }}
                                          />
                                        </div>
                                        <div className="grid gap-1.5">
                                          <span className="text-muted-foreground">Separator</span>
                                          <div className="flex flex-wrap gap-1.5">
                                            {SEPARATOR_OPTIONS.map((opt) => (
                                              <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => {
                                                  markCustom()
                                                  setGenSep(opt.id)
                                                }}
                                                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                                  genSep === opt.id
                                                    ? "border-primary bg-primary/15 text-primary"
                                                    : "bg-muted/30 text-muted-foreground hover:text-foreground"
                                                }`}
                                              >
                                                {opt.label}
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                        <div className="flex flex-wrap gap-4">
                                          <label className="inline-flex cursor-pointer items-center gap-1.5">
                                            <Checkbox
                                              checked={genCap}
                                              onCheckedChange={(v) => {
                                                markCustom()
                                                setGenCap(v === true)
                                              }}
                                            />
                                            <span>Capitalise words</span>
                                          </label>
                                          <label className="inline-flex cursor-pointer items-center gap-1.5">
                                            <Checkbox
                                              checked={genNum}
                                              onCheckedChange={(v) => {
                                                markCustom()
                                                setGenNum(v === true)
                                              }}
                                            />
                                            <span>Include random number</span>
                                          </label>
                                        </div>
                                      </div>
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>

                              {/* Section B: Length Slider */}
                              <div className="overflow-hidden rounded-xl border bg-background">
                                <button
                                  type="button"
                                  onClick={() => toggleGenSection("length")}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-medium hover:bg-muted/30"
                                >
                                  <span>{genMode === "random" ? "Password length" : "Minimum length"}</span>
                                  <span className="flex items-center gap-1.5">
                                    <Badge variant="outline" className="font-mono text-[10px]">
                                      {genLength} chars
                                    </Badge>
                                    {genSections.length ? <ChevronUpIcon className="size-3.5" /> : <ChevronDownIcon className="size-3.5" />}
                                  </span>
                                </button>
                                {genSections.length ? (
                                  <div className="grid gap-2.5 border-t p-3">
                                    <Slider
                                      min={8}
                                      max={128}
                                      step={1}
                                      value={[genLength]}
                                      onValueChange={(v) => {
                                        markCustom()
                                        setGenLength(v[0])
                                      }}
                                    />
                                    <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
                                      <span>8</span>
                                      <span>16</span>
                                      <span>32</span>
                                      <span>64</span>
                                      <span>128</span>
                                    </div>
                                  </div>
                                ) : null}
                              </div>

                              {/* Section C: Character Types & NumberStepper Minimums */}
                              <div className="overflow-hidden rounded-xl border bg-background">
                                <button
                                  type="button"
                                  onClick={() => toggleGenSection("characters")}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-medium hover:bg-muted/30"
                                >
                                  <span>Character types &amp; minimums</span>
                                  <span className="flex items-center gap-1.5">
                                    <Badge variant="outline" className="text-[10px]">
                                      {genPrefs.length}/4 types
                                    </Badge>
                                    {genSections.characters ? <ChevronUpIcon className="size-3.5" /> : <ChevronDownIcon className="size-3.5" />}
                                  </span>
                                </button>
                                {genSections.characters ? (
                                  <div className="grid gap-2.5 border-t p-3 text-xs">
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      {CHAR_OPTIONS.map((opt) => {
                                        const enabled = genPrefs.includes(opt.id)
                                        return (
                                          <div
                                            key={opt.id}
                                            className={`grid gap-2 rounded-lg border p-2.5 ${enabled ? "bg-card" : "bg-muted/30 opacity-70"}`}
                                          >
                                            <label className="flex cursor-pointer items-center justify-between gap-1.5">
                                              <span className="inline-flex items-center gap-1.5 font-medium">
                                                <Checkbox
                                                  checked={enabled}
                                                  onCheckedChange={(v) => toggleGenPref(opt.id, v === true)}
                                                />
                                                <span>
                                                  {opt.label}{" "}
                                                  <span className="font-mono text-[10px] text-muted-foreground">({opt.example})</span>
                                                </span>
                                              </span>
                                              <span className="text-[10px] text-muted-foreground">Min</span>
                                            </label>
                                            <NumberStepper
                                              id={`dev-min-${opt.id}`}
                                              min={0}
                                              max={genLength}
                                              disabled={!enabled}
                                              increaseLabel={`Increase min ${opt.label}`}
                                              decreaseLabel={`Decrease min ${opt.label}`}
                                              value={genMins[opt.id]}
                                              onChange={(val) => {
                                                markCustom()
                                                setGenMins((cur) => ({ ...cur, [opt.id]: val }))
                                              }}
                                            />
                                          </div>
                                        )
                                      })}
                                    </div>
                                    <label className="inline-flex cursor-pointer items-center gap-2 text-muted-foreground">
                                      <Checkbox
                                        checked={genNoAmbiguous}
                                        onCheckedChange={(v) => {
                                          markCustom()
                                          setGenNoAmbiguous(v === true)
                                        }}
                                      />
                                      <span>
                                        Exclude ambiguous characters (<code className="font-mono text-[10px]">0/O, 1/l/I, |</code>)
                                      </span>
                                    </label>
                                  </div>
                                ) : null}
                              </div>

                              {/* Section D: All 15 Compliance & Quality Targets */}
                              <div className="overflow-hidden rounded-xl border bg-background">
                                <button
                                  type="button"
                                  onClick={() => toggleGenSection("compliance")}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-medium hover:bg-muted/30"
                                >
                                  <span>Compliance &amp; quality targets</span>
                                  <span className="flex items-center gap-1.5">
                                    <Badge variant="outline" className="text-[10px]">
                                      {genTargets.length}/{VALID_TARGETS.length}
                                    </Badge>
                                    {genSections.compliance ? <ChevronUpIcon className="size-3.5" /> : <ChevronDownIcon className="size-3.5" />}
                                  </span>
                                </button>
                                {genSections.compliance ? (
                                  <div className="grid gap-2.5 border-t p-3 text-xs">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] text-muted-foreground">Select standards enforced during generation</span>
                                      <div className="flex items-center gap-2 text-[11px]">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            markCustom()
                                            setGenTargets([...VALID_TARGETS])
                                          }}
                                          className="font-medium text-primary hover:underline"
                                        >
                                          Select all
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            markCustom()
                                            setGenTargets([])
                                          }}
                                          className="text-muted-foreground hover:text-foreground hover:underline"
                                        >
                                          Clear
                                        </button>
                                      </div>
                                    </div>
                                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                      {VALID_TARGETS.map((id) => {
                                        const checked = genTargets.includes(id)
                                        return (
                                          <label
                                            key={id}
                                            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 transition-colors ${
                                              checked ? "border-emerald-600/35 bg-emerald-500/5" : "hover:bg-muted/40"
                                            }`}
                                          >
                                            <Checkbox
                                              checked={checked}
                                              onCheckedChange={(v) => toggleGenTarget(id, v === true)}
                                            />
                                            <span className="truncate text-[11.5px] font-medium">{TARGET_LABELS[id]}</span>
                                          </label>
                                        )
                                      })}
                                    </div>
                                  </div>
                                ) : null}
                              </div>

                              {/* Section E: Rainbow-Table Lookup & Hash Types (Exact LookupSettings!) */}
                              <div className="overflow-hidden rounded-xl border bg-background">
                                <button
                                  type="button"
                                  onClick={() => toggleGenSection("lookup")}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-medium hover:bg-muted/30"
                                >
                                  <span>Rainbow-table lookup &amp; hash types</span>
                                  <span className="flex items-center gap-1.5">
                                    <Badge variant="outline" className="text-[10px]">
                                      {genDoLookup ? `${genSelectedSites.length || 1} site${genSelectedSites.length === 1 ? "" : "s"}` : "Local only"}
                                    </Badge>
                                    {genSections.lookup ? <ChevronUpIcon className="size-3.5" /> : <ChevronDownIcon className="size-3.5" />}
                                  </span>
                                </button>
                                {genSections.lookup ? (
                                  <div className="grid gap-4 border-t p-3 text-xs">
                                    <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                                      <Checkbox checked={genDoLookup} onCheckedChange={(v) => setGenDoLookup(v === true)} />
                                      <span>Run online breach &amp; rainbow-table verification (lookup={String(genDoLookup)})</span>
                                    </label>
                                    {genDoLookup ? (
                                      <LookupSettings
                                        hashTypes={hashTypes}
                                        lookupSites={lookupSites}
                                        hashScope={genHashScope}
                                        selectedHashTypes={genSelectedHashes}
                                        selectedLookupSites={genSelectedSites}
                                        lookupMode={genLookupMode}
                                        onHashScopeChange={(val) => {
                                          setGenHashScope(val)
                                          if (val === "specific" && genSelectedHashes.length === 0) {
                                            setGenSelectedHashes(commonHashTypes)
                                          }
                                        }}
                                        onSelectedHashTypesChange={setGenSelectedHashes}
                                        onSelectedLookupSitesChange={setGenSelectedSites}
                                        onLookupModeChange={setGenLookupMode}
                                      />
                                    ) : null}
                                  </div>
                                ) : null}
                              </div>

                              {/* Section F: Response Payload Fields */}
                              <div className="overflow-hidden rounded-xl border bg-background">
                                <button
                                  type="button"
                                  onClick={() => toggleGenSection("response")}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-xs font-medium hover:bg-muted/30"
                                >
                                  <span>JSON response fields</span>
                                  {genSections.response ? <ChevronUpIcon className="size-3.5" /> : <ChevronDownIcon className="size-3.5" />}
                                </button>
                                {genSections.response ? (
                                  <div className="flex flex-wrap gap-4 border-t p-3 text-xs">
                                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                                      <Checkbox checked={genIncludeAnalysis} onCheckedChange={(v) => setGenIncludeAnalysis(v === true)} />
                                      <span>includeAnalysis</span>
                                    </label>
                                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                                      <Checkbox checked={genIncludeHashes} onCheckedChange={(v) => setGenIncludeHashes(v === true)} />
                                      <span>includeHashes</span>
                                    </label>
                                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                                      <Checkbox checked={genIncludeStorageHashes} onCheckedChange={(v) => setGenIncludeStorageHashes(v === true)} />
                                      <span>includeStorageHashes</span>
                                    </label>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        ) : null}

                        {/* ==== 2. /dev/check — 100% parity with /check ==== */}
                        {ep.id === "check" ? (
                          <div className="grid min-w-0 gap-4">
                            <div className="grid gap-1.5">
                              <Label htmlFor="dev-check-pw" className="text-xs font-medium">
                                Password
                              </Label>
                              <div className="relative">
                                <Input
                                  id="dev-check-pw"
                                  type={checkVisible ? "text" : "password"}
                                  value={checkPassword}
                                  onChange={(e) => setCheckPassword(e.target.value)}
                                  className="pr-10 font-mono"
                                  placeholder="Enter test password"
                                />
                                <button
                                  type="button"
                                  onClick={() => setCheckVisible((v) => !v)}
                                  aria-label={checkVisible ? "Hide password" : "Show password"}
                                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                  {checkVisible ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                                </button>
                              </div>
                            </div>

                            <div className="rounded-xl border bg-background p-3.5">
                              <LookupSettings
                                hashTypes={hashTypes}
                                lookupSites={lookupSites}
                                hashScope={checkHashScope}
                                selectedHashTypes={checkSelectedHashes}
                                selectedLookupSites={checkSelectedSites}
                                lookupMode={checkLookupMode}
                                onHashScopeChange={(val) => {
                                  setCheckHashScope(val)
                                  if (val === "specific" && checkSelectedHashes.length === 0) {
                                    setCheckSelectedHashes(commonHashTypes)
                                  }
                                }}
                                onSelectedHashTypesChange={setCheckSelectedHashes}
                                onSelectedLookupSitesChange={setCheckSelectedSites}
                                onLookupModeChange={setCheckLookupMode}
                              />
                            </div>

                            <div className="flex flex-wrap gap-4 border-t pt-3 text-xs">
                              <label className="inline-flex cursor-pointer items-center gap-1.5">
                                <Checkbox checked={checkIncludeAnalysis} onCheckedChange={(v) => setCheckIncludeAnalysis(v === true)} />
                                <span>includeAnalysis</span>
                              </label>
                              <label className="inline-flex cursor-pointer items-center gap-1.5">
                                <Checkbox checked={checkIncludeHashes} onCheckedChange={(v) => setCheckIncludeHashes(v === true)} />
                                <span>includeHashes</span>
                              </label>
                              <label className="inline-flex cursor-pointer items-center gap-1.5">
                                <Checkbox checked={checkIncludeStorageHashes} onCheckedChange={(v) => setCheckIncludeStorageHashes(v === true)} />
                                <span>includeStorageHashes</span>
                              </label>
                            </div>
                          </div>
                        ) : null}

                        {/* ==== 3. /dev/analyse — 100% parity with /analyse ==== */}
                        {ep.id === "analyse" ? (
                          <div className="grid min-w-0 gap-4">
                            <div className="grid gap-1.5">
                              <Label htmlFor="dev-analyse-pw" className="text-xs font-medium">
                                Password (100% local)
                              </Label>
                              <div className="relative">
                                <Input
                                  id="dev-analyse-pw"
                                  type={analyseVisible ? "text" : "password"}
                                  value={analysePassword}
                                  onChange={(e) => setAnalysePassword(e.target.value)}
                                  className="pr-10 font-mono"
                                  placeholder="Enter test password"
                                />
                                <button
                                  type="button"
                                  onClick={() => setAnalyseVisible((v) => !v)}
                                  aria-label={analyseVisible ? "Hide password" : "Show password"}
                                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                  {analyseVisible ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                                </button>
                              </div>
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                              <div className="grid gap-1.5">
                                <Label htmlFor="dev-analyse-salt" className="text-xs font-medium">
                                  Optional Salt
                                </Label>
                                <Input
                                  id="dev-analyse-salt"
                                  value={analyseSalt}
                                  onChange={(e) => setAnalyseSalt(e.target.value)}
                                  placeholder="optional"
                                  className="font-mono text-xs"
                                />
                              </div>
                              <div className="grid gap-1.5">
                                <Label htmlFor="dev-analyse-pepper" className="text-xs font-medium">
                                  Optional Pepper
                                </Label>
                                <Input
                                  id="dev-analyse-pepper"
                                  value={analysePepper}
                                  onChange={(e) => setAnalysePepper(e.target.value)}
                                  placeholder="optional"
                                  className="font-mono text-xs"
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-4 border-t pt-3 text-xs">
                              <label className="inline-flex cursor-pointer items-center gap-1.5">
                                <Checkbox checked={analyseIncludeHashes} onCheckedChange={(v) => setAnalyseIncludeHashes(v === true)} />
                                <span>includeHashes</span>
                              </label>
                              <label className="inline-flex cursor-pointer items-center gap-1.5">
                                <Checkbox checked={analyseIncludeStorageHashes} onCheckedChange={(v) => setAnalyseIncludeStorageHashes(v === true)} />
                                <span>includeStorageHashes (Argon2id / scrypt / PBKDF2 / bcrypt)</span>
                              </label>
                            </div>
                          </div>
                        ) : null}

                        {/* ==== 4. /dev/compliance — Themed Pill Filters (zero raw selects!) ==== */}
                        {ep.id === "compliance" ? (
                          <div className="grid min-w-0 gap-4">
                            <div className="grid gap-2">
                              <Label className="text-xs font-medium">Filter by Standard (standard)</Label>
                              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                                <button
                                  type="button"
                                  onClick={() => setCompStandard("")}
                                  className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                                    compStandard === ""
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "bg-background hover:bg-muted/50"
                                  }`}
                                >
                                  All 12 Standards
                                </button>
                                {COMPLIANCE_PRESETS.map((std) => {
                                  const active = compStandard === std.id
                                  return (
                                    <button
                                      key={std.id}
                                      type="button"
                                      onClick={() => setCompStandard(std.id)}
                                      className={`flex min-w-0 items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs font-medium transition-colors ${
                                        active
                                          ? "border-primary bg-primary/10 text-primary ring-1 ring-primary"
                                          : "bg-background text-foreground hover:bg-muted/50"
                                      }`}
                                    >
                                      <span className="flex min-w-0 items-center gap-1.5">
                                        <ComplianceBodyLogo id={std.id} size="xs" />
                                        <span className="truncate text-[11px]">{std.label}</span>
                                      </span>
                                      <ComplianceRegionIcon id={std.id} />
                                    </button>
                                  )
                                })}
                              </div>
                            </div>

                            <div className="grid gap-2 border-t pt-3">
                              <Label className="text-xs font-medium">Filter by Pattern Pillar (pillar)</Label>
                              <div className="flex flex-wrap gap-1.5">
                                {PILLAR_FILTERS.map((p) => {
                                  const active = compPillar === p.id
                                  return (
                                    <button
                                      key={p.id || "all"}
                                      type="button"
                                      onClick={() => setCompPillar(p.id)}
                                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                                        active
                                          ? "border-primary bg-primary text-primary-foreground"
                                          : "bg-background text-foreground hover:bg-muted/50"
                                      }`}
                                    >
                                      {p.label}
                                    </button>
                                  )
                                })}
                              </div>
                            </div>
                          </div>
                        ) : null}

                        {/* Execute Action Row */}
                        <div className="flex flex-wrap items-center gap-2 border-t pt-3.5">
                          <Button type="button" className="gap-2" onClick={executeRequest} disabled={running}>
                            {running ? <Loader2Icon className="size-4 animate-spin" /> : <PlayIcon className="size-4" />}
                            {running ? "Executing…" : "Execute"}
                          </Button>
                          {requestSpec.directGetUrl ? (
                            <Button asChild variant="outline" size="sm" className="h-9 gap-1.5">
                              <a href={requestSpec.directGetUrl} target="_blank" rel="noopener noreferrer">
                                <ExternalLinkIcon className="size-3.5" />
                                Open JSON
                              </a>
                            </Button>
                          ) : null}
                        </div>
                      </div>

                      {/* RIGHT: Rounded StablePass-Themed Request Builder & Live Response */}
                      <div className="grid min-w-0 grid-cols-1 content-start gap-4">
                        {/* Request Snippet Card */}
                        <div className="min-w-0 overflow-hidden rounded-xl border border-teal-900/35 bg-[#0d1f24] text-teal-50 shadow-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-900/45 bg-[#09171b] px-3.5 py-2">
                            <div className="flex flex-wrap items-center gap-1">
                              {availableCodeTabs.map(([id, label]) => (
                                <button
                                  key={id}
                                  type="button"
                                  onClick={() => setCodeLang(id)}
                                  className={`rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                                    effectiveCodeLang === id
                                      ? "bg-teal-500/20 text-teal-200 ring-1 ring-inset ring-teal-400/30"
                                      : "text-teal-200/60 hover:bg-teal-950/80 hover:text-teal-100"
                                  }`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => copyText(codeSnippets[effectiveCodeLang], "Request snippet", `snip-${ep.id}`)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-teal-800/70 bg-teal-950/70 px-2.5 py-1 text-[11px] font-medium text-teal-100 transition-colors hover:border-teal-600 hover:bg-teal-900/70"
                            >
                              {copiedKey === `snip-${ep.id}` ? <CheckIcon className="size-3 text-emerald-400" /> : <CopyIcon className="size-3" />}
                              {copiedKey === `snip-${ep.id}` ? "Copied" : "Copy"}
                            </button>
                          </div>
                          <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap break-all p-4 font-mono text-xs leading-relaxed text-sky-200">
                            <code>{codeSnippets[effectiveCodeLang]}</code>
                          </pre>
                        </div>

                        {/* Live JSON Response Card */}
                        <div className="min-w-0 overflow-hidden rounded-xl border border-teal-900/35 bg-[#0d1f24] text-teal-50 shadow-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-900/45 bg-[#09171b] px-3.5 py-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Code2Icon className="size-3.5 text-teal-400" />
                              <span className="font-mono text-[11px] font-semibold tracking-wide text-teal-100 uppercase">
                                Response
                              </span>
                              {activeResponse ? (
                                <>
                                  <span
                                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                      activeResponse.status >= 200 && activeResponse.status < 300
                                        ? "bg-emerald-500/20 text-emerald-300"
                                        : "bg-rose-500/20 text-rose-300"
                                    }`}
                                  >
                                    HTTP {activeResponse.status}
                                  </span>
                                  <span className="font-mono text-[11px] text-teal-200/70">{activeResponse.ms} ms</span>
                                  <span className="hidden rounded bg-teal-950/90 px-1.5 py-0.5 font-mono text-[10px] text-teal-300/80 sm:inline">
                                    {activeResponse.cacheControl}
                                  </span>
                                </>
                              ) : null}
                            </div>
                            {activeResponse?.json ? (
                              <button
                                type="button"
                                onClick={() => copyText(activeResponse.json, "JSON response", `json-${ep.id}`)}
                                className="inline-flex items-center gap-1.5 rounded-md border border-teal-800/70 bg-teal-950/70 px-2.5 py-1 text-[11px] font-medium text-teal-100 transition-colors hover:border-teal-600 hover:bg-teal-900/70"
                              >
                                {copiedKey === `json-${ep.id}` ? <CheckIcon className="size-3 text-emerald-400" /> : <CopyIcon className="size-3" />}
                                {copiedKey === `json-${ep.id}` ? "Copied" : "Copy JSON"}
                              </button>
                            ) : null}
                          </div>
                          <pre className="min-h-[13rem] max-h-[28rem] overflow-y-auto whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed">
                            {activeResponse?.json ? (
                              <code>
                                <HighlightedJson json={activeResponse.json} />
                              </code>
                            ) : (
                              <code className="text-teal-200/45">
                                {'// Click "Execute" to send a live request and inspect the JSON response.'}
                              </code>
                            )}
                          </pre>
                        </div>
                      </div>
                    </div>

                    {/* Inline Swagger Parameter Schema Table */}
                    <div className="overflow-hidden rounded-xl border bg-muted/10">
                      <button
                        type="button"
                        onClick={() => setSchemaOpen((cur) => ({ ...cur, [ep.id]: !cur[ep.id] }))}
                        className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-semibold hover:bg-muted/30"
                      >
                        <span className="inline-flex items-center gap-2">
                          <BookOpenIcon className="size-3.5 text-primary" />
                          <span>
                            Schema &amp; Parameter Reference for <code className="font-mono text-primary">{ep.path}</code>
                          </span>
                          <Badge variant="secondary" className="text-[10px]">
                            {docs.length} params
                          </Badge>
                        </span>
                        {isSchemaOpen ? <ChevronUpIcon className="size-4 text-muted-foreground" /> : <ChevronDownIcon className="size-4 text-muted-foreground" />}
                      </button>
                      {isSchemaOpen ? (
                        <div className="divide-y border-t bg-card text-xs">
                          {docs.map((param) => (
                            <div
                              key={param.name}
                              className="grid gap-1.5 px-4 py-2.5 sm:grid-cols-[14rem_8rem_minmax(0,1fr)] sm:items-start sm:gap-4"
                            >
                              <code className="break-words font-mono text-[11px] font-semibold text-foreground">
                                {param.name}
                              </code>
                              <div className="flex flex-wrap items-center gap-1.5 sm:flex-col sm:items-start sm:gap-0.5">
                                <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                                  {param.type}
                                </span>
                                <span className="font-mono text-[10px] text-muted-foreground">
                                  default: {param.defaultVal}
                                </span>
                              </div>
                              <p className="leading-relaxed text-muted-foreground">{param.desc}</p>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </section>

      {/* Reliability, Privacy & Hosting Strip */}
      <section className="grid min-w-0 gap-4 md:grid-cols-3">
        <Card className="shadow-xs">
          <CardHeader className="pb-2">
            <GaugeIcon className="mb-1 size-5 text-primary" />
            <CardTitle className="text-base">Fair Rate Limits</CardTitle>
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-muted-foreground">
            Per IP: <code>/dev/generate</code> 12/min · <code>/dev/check</code> 20/min · <code>/dev/analyse</code>{" "}
            60/min · <code>/dev/compliance</code> 120/min. Exceeding returns HTTP <code>429</code> with{" "}
            <code>Retry-After</code>.
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="pb-2">
            <LockIcon className="mb-1 size-5 text-primary" />
            <CardTitle className="text-base">Zero Storage &amp; Privacy</CardTitle>
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-muted-foreground">
            Password routes always set <code>Cache-Control: no-store</code> and never log or persist inputs. Prefer{" "}
            <code>POST</code> JSON bodies for real credentials so they never appear in proxy URL logs.
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardHeader className="pb-2">
            <ServerIcon className="mb-1 size-5 text-primary" />
            <CardTitle className="text-base">Fast &amp; Self-Hostable</CardTitle>
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-muted-foreground">
            Defaults use fast HIBP k-anonymity and skip heavy KDF hashing unless requested for sub-second responses.
            Need higher throughput?{" "}
            <Link to="/about" className="font-medium text-primary underline-offset-4 hover:underline">
              Self-host with Docker
            </Link>
            .
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
