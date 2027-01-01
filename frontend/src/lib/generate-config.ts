import type { HashScope, LookupMode } from "@/lib/api"
import type { CharacterPreference } from "@/lib/password"

export type PasswordMode = "random" | "memorable" | "pronounceable"
export type WordSeparator = "-" | "." | "_" | "/" | " " | "random"

export type ComplianceTargetId =
  | "nist"
  | "owasp"
  | "cisa"
  | "ncsc"
  | "pcidss"
  | "iso27001"
  | "soc2"
  | "hipaa"
  | "cyberessentials"
  | "cis"
  | "gdpr_nis2"
  | "bsi_anssi"
  | "patterns"
  | "guessing"
  | "overview"

export type PresetId =
  | "maximum"
  | "balanced"
  | "baseline"
  | "custom"
  | "nist"
  | "owasp"
  | "cisa"
  | "ncsc"
  | "pcidss"
  | "iso27001"
  | "soc2"
  | "hipaa"
  | "cyberessentials"
  | "cis"
  | "gdpr_nis2"
  | "bsi_anssi"

export type GenerateConfig = {
  preset: PresetId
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
  hashScope: HashScope
  hashTypes: string[]
  lookupMode: LookupMode
  lookupSites: string[]
}

export type PartialGenerateConfig = {
  preset?: PresetId
  mode?: PasswordMode
  length?: number
  preferences?: CharacterPreference[]
  minimums?: Partial<Record<CharacterPreference, number>>
  excludeAmbiguous?: boolean
  wordCount?: number
  wordSeparator?: WordSeparator
  capitalizeWords?: boolean
  includeNumber?: boolean
  targets?: ComplianceTargetId[]
  hashScope?: HashScope
  hashTypes?: string[]
  lookupMode?: LookupMode
  lookupSites?: string[]
  hasCustomOverrides?: boolean
}

export const VALID_PRESETS: PresetId[] = [
  "maximum",
  "balanced",
  "baseline",
  "custom",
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
]

export const VALID_TARGETS: ComplianceTargetId[] = [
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

const VALID_MODES: PasswordMode[] = ["random", "memorable", "pronounceable"]
const VALID_SEPARATORS: WordSeparator[] = ["-", ".", "_", "/", " ", "random"]
const VALID_HASH_SCOPES: HashScope[] = ["common", "all", "specific"]
const VALID_LOOKUP_MODES: LookupMode[] = ["strict", "complete"]

function clampInt(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)))
}

function normalizePreference(raw: string): CharacterPreference | null {
  const lower = raw.trim().toLowerCase()
  if (lower === "lowercase" || lower === "lower") return "Lowercase"
  if (lower === "uppercase" || lower === "upper") return "Uppercase"
  if (lower === "symbols" || lower === "symbol") return "Symbols"
  if (lower === "numbers" || lower === "number" || lower === "digits") return "Numbers"
  return null
}

function normalizeSeparator(raw: string): WordSeparator | null {
  const trimmed = raw.trim()
  if (trimmed === "space" || raw === " ") return " "
  if (VALID_SEPARATORS.includes(trimmed as WordSeparator)) return trimmed as WordSeparator
  return null
}

function parseBool(raw: string): boolean | undefined {
  const lower = raw.trim().toLowerCase()
  if (lower === "true" || lower === "1" || lower === "yes" || lower === "on") return true
  if (lower === "false" || lower === "0" || lower === "no" || lower === "off") return false
  return undefined
}

/** Build a shareable /generate?... URL encoding the current generation settings. */
export function buildShareableGenerateUrl(config: GenerateConfig, origin?: string): string {
  const base = origin || (typeof window !== "undefined" ? window.location.origin : "https://stablepass.com")
  const params = new URLSearchParams()

  params.set("preset", config.preset)

  if (config.preset === "custom") {
    params.set("mode", config.mode)
    params.set("length", String(config.length))
    if (config.preferences.length) {
      params.set("types", config.preferences.join(","))
    }
    params.set(
      "min",
      `${config.minimums.Lowercase},${config.minimums.Uppercase},${config.minimums.Symbols},${config.minimums.Numbers}`
    )
    if (config.excludeAmbiguous) {
      params.set("noAmbiguous", "true")
    }
    if (config.mode !== "random") {
      params.set("words", String(config.wordCount))
      params.set("sep", config.wordSeparator === " " ? "space" : config.wordSeparator)
      params.set("cap", String(config.capitalizeWords))
      params.set("num", String(config.includeNumber))
    }
    params.set("targets", config.targets.join(","))
  }

  if (config.hashScope !== "common") {
    params.set("hashScope", config.hashScope)
  }
  if (config.hashScope === "specific" && config.hashTypes.length > 0) {
    params.set("hashes", config.hashTypes.join(","))
  }
  if (config.lookupMode !== "strict") {
    params.set("lookupMode", config.lookupMode)
  }
  if (config.lookupSites.length > 0) {
    params.set("sites", config.lookupSites.join(","))
  }

  return `${base}/generate?${params.toString()}`
}

/** Parse query parameters into a partial GenerateConfig (returns null if no relevant params exist). */
export function parseGenerateConfigFromParams(
  searchParams: URLSearchParams,
  validLookupSiteIds: string[],
  validHashTypeIds: string[]
): PartialGenerateConfig | null {
  const relevantKeys = [
    "preset",
    "mode",
    "length",
    "types",
    "min",
    "noAmbiguous",
    "words",
    "sep",
    "cap",
    "num",
    "targets",
    "hashScope",
    "hashes",
    "lookupMode",
    "sites",
  ]
  if (!relevantKeys.some((k) => searchParams.has(k))) {
    return null
  }

  const out: PartialGenerateConfig = {}

  const rawPreset = searchParams.get("preset")?.trim().toLowerCase()
  if (rawPreset && VALID_PRESETS.includes(rawPreset as PresetId)) {
    out.preset = rawPreset as PresetId
  }

  const rawMode = searchParams.get("mode")?.trim().toLowerCase()
  if (rawMode && VALID_MODES.includes(rawMode as PasswordMode)) {
    out.mode = rawMode as PasswordMode
    out.hasCustomOverrides = true
  }

  const rawLen = searchParams.get("length")
  if (rawLen !== null && !Number.isNaN(Number(rawLen))) {
    out.length = clampInt(Number(rawLen), 8, 128)
    out.hasCustomOverrides = true
  }

  const rawTypes = searchParams.get("types")
  if (rawTypes !== null) {
    const parsed = rawTypes
      .split(",")
      .map(normalizePreference)
      .filter((x): x is CharacterPreference => Boolean(x))
    if (parsed.length > 0) {
      out.preferences = Array.from(new Set(parsed))
      out.hasCustomOverrides = true
    }
  }

  const rawMin = searchParams.get("min")
  if (rawMin !== null) {
    const parts = rawMin.split(",").map((v) => Number(v.trim()))
    if (parts.length === 4 && parts.every((n) => !Number.isNaN(n))) {
      out.minimums = {
        Lowercase: clampInt(parts[0], 0, 128),
        Uppercase: clampInt(parts[1], 0, 128),
        Symbols: clampInt(parts[2], 0, 128),
        Numbers: clampInt(parts[3], 0, 128),
      }
      out.hasCustomOverrides = true
    }
  }

  const rawNoAmb = searchParams.get("noAmbiguous")
  if (rawNoAmb !== null) {
    const b = parseBool(rawNoAmb)
    if (b !== undefined) {
      out.excludeAmbiguous = b
      out.hasCustomOverrides = true
    }
  }

  const rawWords = searchParams.get("words")
  if (rawWords !== null && !Number.isNaN(Number(rawWords))) {
    out.wordCount = clampInt(Number(rawWords), 3, 8)
    out.hasCustomOverrides = true
  }

  const rawSep = searchParams.get("sep")
  if (rawSep !== null) {
    const sep = normalizeSeparator(rawSep)
    if (sep) {
      out.wordSeparator = sep
      out.hasCustomOverrides = true
    }
  }

  const rawCap = searchParams.get("cap")
  if (rawCap !== null) {
    const b = parseBool(rawCap)
    if (b !== undefined) {
      out.capitalizeWords = b
      out.hasCustomOverrides = true
    }
  }

  const rawNum = searchParams.get("num")
  if (rawNum !== null) {
    const b = parseBool(rawNum)
    if (b !== undefined) {
      out.includeNumber = b
      out.hasCustomOverrides = true
    }
  }

  const rawTargets = searchParams.get("targets")
  if (rawTargets !== null) {
    const parsed = rawTargets
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter((s): s is ComplianceTargetId => VALID_TARGETS.includes(s as ComplianceTargetId))
    out.targets = Array.from(new Set(parsed))
    out.hasCustomOverrides = true
  }

  const rawHashScope = searchParams.get("hashScope")?.trim().toLowerCase()
  if (rawHashScope && VALID_HASH_SCOPES.includes(rawHashScope as HashScope)) {
    out.hashScope = rawHashScope as HashScope
  }

  const rawHashes = searchParams.get("hashes")
  if (rawHashes !== null) {
    const allowed = new Set(validHashTypeIds)
    const parsed = rawHashes
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && (allowed.size === 0 || allowed.has(s)))
    if (parsed.length > 0) {
      out.hashTypes = Array.from(new Set(parsed))
    }
  }

  const rawLookupMode = searchParams.get("lookupMode")?.trim().toLowerCase()
  if (rawLookupMode && VALID_LOOKUP_MODES.includes(rawLookupMode as LookupMode)) {
    out.lookupMode = rawLookupMode as LookupMode
  }

  const rawSites = searchParams.get("sites")
  if (rawSites !== null) {
    const allowed = new Set(validLookupSiteIds)
    const parsed = rawSites
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && (allowed.size === 0 || allowed.has(s)))
    if (parsed.length > 0) {
      out.lookupSites = Array.from(new Set(parsed))
    }
  }

  return out
}

function yamlList(items: string[], indent: string): string {
  if (!items.length) return "[]"
  return "\n" + items.map((item) => `${indent}- ${item}`).join("\n")
}

/** Serialize current generation settings to clean, human-readable YAML. */
export function serializeGenerateConfigToYaml(config: GenerateConfig): string {
  const sepOut = config.wordSeparator === " " ? '" "' : `"${config.wordSeparator}"`
  return [
    "# StablePass Password Generation Config",
    `preset: ${config.preset}`,
    "style:",
    `  mode: ${config.mode} # random | memorable | pronounceable`,
    `  length: ${config.length}`,
    `  wordCount: ${config.wordCount}`,
    `  wordSeparator: ${sepOut}`,
    `  capitalizeWords: ${config.capitalizeWords}`,
    `  includeNumber: ${config.includeNumber}`,
    "characters:",
    `  types:${yamlList(config.preferences, "    ")}`,
    "  minimums:",
    `    Lowercase: ${config.minimums.Lowercase}`,
    `    Uppercase: ${config.minimums.Uppercase}`,
    `    Symbols: ${config.minimums.Symbols}`,
    `    Numbers: ${config.minimums.Numbers}`,
    `  excludeAmbiguous: ${config.excludeAmbiguous}`,
    "compliance:",
    `  targets:${yamlList(config.targets, "    ")}`,
    "lookup:",
    `  hashScope: ${config.hashScope} # common | all | specific`,
    `  hashTypes:${yamlList(config.hashTypes, "    ")}`,
    `  lookupMode: ${config.lookupMode} # strict | complete`,
    `  sites:${yamlList(config.lookupSites, "    ")}`,
  ].join("\n")
}

function stripInlineComment(value: string): string {
  let inSingle = false
  let inDouble = false
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i]
    if (ch === "'" && !inDouble) inSingle = !inSingle
    else if (ch === '"' && !inSingle) inDouble = !inDouble
    else if (ch === "#" && !inSingle && !inDouble && (i === 0 || /\s/.test(value[i - 1]))) {
      return value.slice(0, i).trim()
    }
  }
  return value.trim()
}

function unquote(value: string): string {
  const trimmed = value.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length >= 2)
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

function parseInlineArray(raw: string): string[] | null {
  const trimmed = raw.trim()
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) return null
  const inner = trimmed.slice(1, -1).trim()
  if (!inner) return []
  return inner.split(",").map((part) => unquote(part))
}

/** Parse a pasted YAML configuration string into a validated PartialGenerateConfig. */
export function parseGenerateConfigFromYaml(
  rawYaml: string,
  validLookupSiteIds: string[],
  validHashTypeIds: string[]
): { ok: true; config: PartialGenerateConfig } | { ok: false; error: string } {
  const text = rawYaml.replace(/\r\n/g, "\n").trim()
  if (!text) {
    return { ok: false, error: "Paste a StablePass YAML configuration first." }
  }

  const out: PartialGenerateConfig = {}
  const minimums: Partial<Record<CharacterPreference, number>> = {}
  let recognizedFields = 0
  let currentListKey: "types" | "targets" | "hashTypes" | "sites" | null = null
  const listBuckets: Record<"types" | "targets" | "hashTypes" | "sites", string[]> = {
    types: [],
    targets: [],
    hashTypes: [],
    sites: [],
  }
  const seenLists = new Set<string>()
  let inMinimums = false

  const lines = text.split("\n")
  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (!trimmed || trimmed.startsWith("#") || trimmed === "---" || trimmed === "...") {
      continue
    }

    const indent = rawLine.length - rawLine.trimStart().length

    // YAML list item: "- value"
    if (trimmed.startsWith("-")) {
      if (!currentListKey) continue
      const itemVal = unquote(stripInlineComment(trimmed.slice(1)))
      if (itemVal) {
        listBuckets[currentListKey].push(itemVal)
      }
      continue
    }

    const colonIdx = trimmed.indexOf(":")
    if (colonIdx === -1) {
      return { ok: false, error: `Could not parse YAML line: "${trimmed}"` }
    }

    const key = trimmed.slice(0, colonIdx).trim()
    const keyLower = key.toLowerCase()
    const valuePart = stripInlineComment(trimmed.slice(colonIdx + 1))

    if (indent <= 2 && keyLower !== "minimums") {
      inMinimums = false
    }

    // Section headers
    if (!valuePart && ["style", "characters", "compliance", "lookup"].includes(keyLower)) {
      currentListKey = null
      inMinimums = false
      continue
    }
    if (!valuePart && keyLower === "minimums") {
      currentListKey = null
      inMinimums = true
      continue
    }

    // List keys
    if (["types", "preferences", "targets", "hashtypes", "sites", "lookupsites"].includes(keyLower)) {
      const targetBucket: "types" | "targets" | "hashTypes" | "sites" =
        keyLower === "types" || keyLower === "preferences"
          ? "types"
          : keyLower === "targets"
            ? "targets"
            : keyLower === "hashtypes"
              ? "hashTypes"
              : "sites"
      seenLists.add(targetBucket)
      recognizedFields += 1
      if (!valuePart) {
        currentListKey = targetBucket
      } else {
        currentListKey = null
        const inline = parseInlineArray(valuePart)
        if (inline !== null) {
          listBuckets[targetBucket] = inline
        } else {
          listBuckets[targetBucket] = valuePart.split(",").map((s) => unquote(s)).filter(Boolean)
        }
      }
      continue
    }

    currentListKey = null

    // Minimums nested keys
    if (inMinimums) {
      const pref = normalizePreference(key)
      if (pref && !Number.isNaN(Number(valuePart))) {
        minimums[pref] = clampInt(Number(valuePart), 0, 128)
        recognizedFields += 1
        out.hasCustomOverrides = true
        continue
      }
    }

    const val = unquote(valuePart)

    if (keyLower === "preset") {
      const lowerVal = val.toLowerCase()
      if (!VALID_PRESETS.includes(lowerVal as PresetId)) {
        return { ok: false, error: `Unknown preset "${val}".` }
      }
      out.preset = lowerVal as PresetId
      recognizedFields += 1
    } else if (keyLower === "mode" || keyLower === "passwordmode") {
      const lowerVal = val.toLowerCase()
      if (!VALID_MODES.includes(lowerVal as PasswordMode)) {
        return { ok: false, error: `Unknown style mode "${val}". Expected random, memorable, or pronounceable.` }
      }
      out.mode = lowerVal as PasswordMode
      out.hasCustomOverrides = true
      recognizedFields += 1
    } else if (keyLower === "length" || keyLower === "passwordlength") {
      const num = Number(val)
      if (Number.isNaN(num)) return { ok: false, error: `Invalid length "${val}".` }
      out.length = clampInt(num, 8, 128)
      out.hasCustomOverrides = true
      recognizedFields += 1
    } else if (keyLower === "wordcount") {
      const num = Number(val)
      if (Number.isNaN(num)) return { ok: false, error: `Invalid wordCount "${val}".` }
      out.wordCount = clampInt(num, 3, 8)
      out.hasCustomOverrides = true
      recognizedFields += 1
    } else if (keyLower === "wordseparator" || keyLower === "separator") {
      const sep = normalizeSeparator(val)
      if (!sep) return { ok: false, error: `Unknown wordSeparator "${val}".` }
      out.wordSeparator = sep
      out.hasCustomOverrides = true
      recognizedFields += 1
    } else if (keyLower === "capitalizewords" || keyLower === "capitalize") {
      const b = parseBool(val)
      if (b !== undefined) {
        out.capitalizeWords = b
        out.hasCustomOverrides = true
        recognizedFields += 1
      }
    } else if (keyLower === "includenumber") {
      const b = parseBool(val)
      if (b !== undefined) {
        out.includeNumber = b
        out.hasCustomOverrides = true
        recognizedFields += 1
      }
    } else if (keyLower === "excludeambiguous") {
      const b = parseBool(val)
      if (b !== undefined) {
        out.excludeAmbiguous = b
        out.hasCustomOverrides = true
        recognizedFields += 1
      }
    } else if (keyLower === "hashscope") {
      const lowerVal = val.toLowerCase()
      if (!VALID_HASH_SCOPES.includes(lowerVal as HashScope)) {
        return { ok: false, error: `Unknown hashScope "${val}". Expected common, all, or specific.` }
      }
      out.hashScope = lowerVal as HashScope
      recognizedFields += 1
    } else if (keyLower === "lookupmode") {
      const lowerVal = val.toLowerCase()
      if (!VALID_LOOKUP_MODES.includes(lowerVal as LookupMode)) {
        return { ok: false, error: `Unknown lookupMode "${val}". Expected strict or complete.` }
      }
      out.lookupMode = lowerVal as LookupMode
      recognizedFields += 1
    }
  }

  if (Object.keys(minimums).length > 0) {
    out.minimums = minimums
  }

  if (seenLists.has("types")) {
    const parsed = listBuckets.types
      .map(normalizePreference)
      .filter((p): p is CharacterPreference => Boolean(p))
    if (parsed.length > 0) {
      out.preferences = Array.from(new Set(parsed))
      out.hasCustomOverrides = true
    }
  }

  if (seenLists.has("targets")) {
    const parsed = listBuckets.targets
      .map((s) => s.trim().toLowerCase())
      .filter((s): s is ComplianceTargetId => VALID_TARGETS.includes(s as ComplianceTargetId))
    out.targets = Array.from(new Set(parsed))
    out.hasCustomOverrides = true
  }

  if (seenLists.has("hashTypes")) {
    const allowed = new Set(validHashTypeIds)
    out.hashTypes = Array.from(
      new Set(listBuckets.hashTypes.filter((s) => s && (allowed.size === 0 || allowed.has(s))))
    )
  }

  if (seenLists.has("sites")) {
    const allowed = new Set(validLookupSiteIds)
    const parsed = listBuckets.sites.filter((s) => s && (allowed.size === 0 || allowed.has(s)))
    if (parsed.length > 0) {
      out.lookupSites = Array.from(new Set(parsed))
    }
  }

  if (recognizedFields === 0) {
    return { ok: false, error: "No recognised StablePass generation settings were found in that YAML." }
  }

  return { ok: true, config: out }
}
