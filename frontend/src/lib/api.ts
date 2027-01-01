export type HashType = {
  id: string
  label: string
  common: boolean
}

export type LookupSite = {
  id: string
  name: string
  hashTypes: string[]
}

export type LookupMode = "strict" | "complete"
export type HashScope = "common" | "all" | "specific"

export type SiteResult = {
  site: string
  hash_type?: string
  status: string
  detail?: string
}

export type MatchResult = {
  site: string
  hash_type?: string
  detail?: string
}

export type AttemptResult = {
  attempt: number
  password: string
  result: string
  matches?: MatchResult[]
}

export type LookupSummary = {
  outcome: string
  matches: MatchResult[]
  sites: SiteResult[]
  skipped?: SiteResult[]
}

export type StreamEvent = {
  event: string
  error?: string
  message?: string
  level?: string
  site?: string
  hash_type?: string
  site_index?: number
  site_total?: number
  attempt?: number
  max_attempts?: number
  password?: string
  status?: string
  detail?: string
  reasons?: string[]
  result?: string
  passwordstatus?: string
  lookup?: LookupSummary
  matches?: MatchResult[]
  attempts?: AttemptResult[]
  passwordstrength?: string
  hashes?: Record<string, string>
  SHA256Hash?: string
  MD5Hash?: string
  SHA1Hash?: string
  SHA224Hash?: string
  SHA384Hash?: string
  SHA512Hash?: string
  BLAKE2BHash?: string
  BLAKE2SHash?: string
  SHA3_224Hash?: string
  SHA3_256Hash?: string
  SHA3_384Hash?: string
  SHA3_512Hash?: string
  MD4Hash?: string
  NTLMHash?: string
  LowercaseCount?: number
  UppercaseCount?: number
  SymbolCount?: number
  NumbersCount?: number
  passwordcharactersorder?: string[]
  hashScope?: string
  selectedHashTypes?: { id: string; label: string }[]
  analysis?: AnalyzeResult
}

export type GuidelineSource = {
  id: string
  name: string
  url: string
  ok: boolean
  fetchedAt?: string | null
}

export type GuidelineRules = {
  nistMinSingleFactor?: number
  nistMinMfa?: number
  nistMinMaxLength?: number
  owaspMinSingleFactor?: number
  owaspMinMfa?: number
  owaspMinMaxLength?: number
  asvsMinLength?: number
  asvsRecommendedLength?: number
  asvsMinMaxLength?: number
  cisaMinLength?: number
}

export type GuidelinesPayload = {
  lastUpdated?: string
  source?: string
  refreshError?: string
  sources?: GuidelineSource[]
  rules?: GuidelineRules
}

export type AnalyzeHash = {
  label: string
  id: string
  value: string
}

export type AnalyzeCompliance = {
  source: string
  rule: string
  passed: boolean
  detail: string
  url: string
}

export type AnalyzeCheckItem = {
  id: string
  label: string
  passed: boolean
  detail: string
}

export type AnalyzeCheckGroup = {
  id: string
  title: string
  checks: AnalyzeCheckItem[]
}

export type AnalyzeResult = {
  event?: string
  error?: string
  message?: string
  password?: string
  salt?: string
  pepper?: string
  passwordstrength?: string
  strong?: boolean
  entropyBits?: number
  charsetSize?: number
  counts?: {
    lowercase: number
    uppercase: number
    numbers: number
    symbols: number
    spaces: number
    unicode: number
    other: number
    unique: number
    length: number
    bytesUtf8: number
    bytesUtf16: number
  }
  layout?: string[]
  findings?: {
    commonPassword?: boolean
    commonPasswordExact?: boolean
    commonPasswordMatch?: string
    sequence?: string
    keyboardWalk?: string
    repeated?: string
    dateLike?: boolean
    leetSpeak?: boolean
    familyMatch?: string
    petMatch?: string
    fansMatch?: string
    fantasyMatch?: string
    commonWordMatch?: string
    categories?: { id: string; label: string; match: string }[]
    leadingOrTrailingSpace?: boolean
    onlyDigits?: boolean
    onlyLetters?: boolean
  }
  checkGroups?: AnalyzeCheckGroup[]
  encodings?: {
    utf8Hex?: string
    base64?: string
    unicodeCodePoints?: string[]
  }
  hashes?: AnalyzeHash[]
  saltPepperHashes?: {
    label: string
    input: string
    sha256: string
    sha512: string
    hmacSha256?: string
    hmacSha512?: string
    hashes?: AnalyzeHash[]
  }[]
  storageHashes?: {
    saltUsed?: string
    saltWasGeneratedForDemo?: boolean
    pepperApplied?: boolean
    pbkdf2?: { algorithm: string; iterations: number; hash: string }
    scrypt?: { algorithm: string; n: number; r: number; p: number; note?: string; hash: string }
    argon2id?: { algorithm: string; hash: string; unavailable?: boolean; note?: string }
    bcrypt?: { algorithm: string; cost?: number; hash: string; unavailable?: boolean; note?: string }
  }
  crackTimes?: {
    onlineThrottled?: string
    onlineUnthrottled?: string
    offlineFastHash?: string
    offlineSlowHash?: string
    note?: string
  }
  compliance?: AnalyzeCompliance[]
  recommendations?: string[]
  guidelines?: GuidelinesPayload
  lookupPerformed?: boolean
  lookupNote?: string
}

export type BootstrapData = {
  csrfToken: string
  hashTypes: HashType[]
  lookupSites: LookupSite[]
  showPerformanceNotice: boolean
  maxGenerationAttempts: number
  guidelines?: GuidelinesPayload
}

export type BreachStats = {
  live: boolean
  source: string
  sourceUrl: string
  apiUrl?: string
  fetchedAt?: string
  year?: number
  catalogueBreaches?: number
  catalogueAccounts?: number
  passwordBreaches?: number
  passwordBreachAccounts?: number
  addedThisYear?: number
  addedThisYearAccounts?: number
  occurredThisYear?: number
  occurredThisYearAccounts?: number
  passwordBreachesAddedThisYear?: number
  passwordBreachAccountsAddedThisYear?: number
  latest?: { name?: string; addedDate?: string; pwnCount?: number } | null
  note?: string
  stale?: boolean
  error?: string
}

let csrfToken = ""

declare global {
  interface Window {
    __STABLEPASS_BOOTSTRAP__?: BootstrapData
  }
}

export function hydrateBootstrap(data: BootstrapData) {
  csrfToken = data.csrfToken
  return data
}

export function readInlineBootstrap(): BootstrapData | null {
  const data = window.__STABLEPASS_BOOTSTRAP__
  if (!data?.csrfToken || !Array.isArray(data.hashTypes)) {
    return null
  }
  if (!Array.isArray(data.lookupSites)) {
    data.lookupSites = []
  }
  return hydrateBootstrap(data)
}

export async function loadBreachStats(): Promise<BreachStats> {
  const response = await fetch("/api/breach-stats", { credentials: "same-origin" })
  if (!response.ok) {
    throw new Error("Could not load breach statistics")
  }
  return (await response.json()) as BreachStats
}

export type NewsHeadline = {
  title: string
  url: string
  source: string
  publishedAt?: string | null
  kind?: "news" | "hibp"
  pwnCount?: number
  breachDate?: string | null
  addedDate?: string | null
}

export type NewsPayload = {
  headlines: NewsHeadline[]
  sources?: { id: string; name: string; url: string }[]
  biggestHeadlines?: NewsHeadline[]
  biggestScope?: "year" | "year-news" | "history" | "current-feed" | "none"
  biggestYear?: number
  biggestSources?: string[]
  hibpLive?: boolean
  biggestNote?: string
  hibpBiggest?: NewsHeadline[]
  hibpBiggestNote?: string
  newsBiggest?: NewsHeadline[]
  newsBiggestNote?: string
  fetchedAt?: string
  live?: boolean
  stale?: boolean
  error?: string
}

export async function loadNews(): Promise<NewsPayload> {
  const response = await fetch("/api/news", { credentials: "same-origin" })
  if (!response.ok) {
    throw new Error("Could not load news headlines")
  }
  return (await response.json()) as NewsPayload
}

export async function loadBootstrap(): Promise<BootstrapData> {
  const inline = readInlineBootstrap()
  if (inline) {
    return inline
  }
  const response = await fetch("/api/bootstrap", { credentials: "same-origin" })
  if (!response.ok) {
    throw new Error("Could not start StablePass")
  }
  const data = (await response.json()) as BootstrapData
  return hydrateBootstrap(data)
}

export function errorTitle(code?: string) {
  switch (code) {
    case "RateLimited":
    case "Busy":
      return "Rate Limited"
    case "NoSafePasswordFound":
      return "Password settings are too weak"
    case "IncompatibleSettings":
      return "Settings conflict with selected targets"
    case "TimedOut":
      return "Lookup timed out"
    default:
      return "Could not finish"
  }
}

export function errorMessage(code?: string, fallback?: string) {
  if (fallback) {
    return fallback
  }
  switch (code) {
    case "Nothing Selected":
      return "Choose at least one character type before generating a password."
    case "NoPasswordEntered":
      return "Enter a password to check."
    case "PasswordTooLong":
      return "Use a password, salt, and pepper of 256 characters or fewer."
    case "NoHashTypes":
      return "Select at least one hash type before running the lookup."
    case "NoLookupSites":
      return "Select at least one lookup site before running the lookup."
    case "NoCoveringSites":
      return "None of the lookup sites currently cover the hash types you selected. Choose common hash types, or include a type that a site can search."
    case "NoSafePasswordFound":
      return "StablePass tried 10 passwords with these settings and every one was found or reversed online. The complexity is very low and easily reversible. Increase the length and include uppercase letters, lowercase letters, numbers, and symbols."
    case "IncompatibleSettings":
      return "These password settings cannot satisfy the selected Compliance & quality targets. Increase length, enable more character types, or untick conflicting targets."
    case "RateLimited":
      return "You currently have another scan running or hit the lookup limit. Please wait for it to finish, manually cancel it, or wait a minute and try again."
    case "Busy":
      return "You currently have another scan running. Please wait for that one to finish or manually cancel it before starting a new one."
    case "Stopped":
      return "Lookup stopped."
    case "Forbidden":
      return "This lookup can only be started from the StablePass page. Reload the page and try again."
    default:
      return "The online hash lookup could not be completed. Please try again in a moment."
  }
}

export function createLookupId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `lookup-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function cancelLookup(lookupId: string, options?: { beacon?: boolean }): Promise<void> {
  if (!lookupId || !csrfToken) {
    return Promise.resolve()
  }
  const formData = new FormData()
  formData.append("lookupId", lookupId)
  formData.append("csrf_token", csrfToken)
  if (options?.beacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
    const sent = navigator.sendBeacon("/lookup-cancel", formData)
    if (sent) {
      return Promise.resolve()
    }
  }
  return fetch("/lookup-cancel", {
    method: "POST",
    body: formData,
    credentials: "same-origin",
    keepalive: true,
    headers: {
      "X-CSRF-Token": csrfToken,
    },
  })
    .then(() => undefined)
    .catch(() => undefined)
}

export async function postLookupStream(
  url: string,
  formData: FormData,
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal
) {
  const response = await fetch(url, {
    method: "POST",
    body: formData,
    credentials: "same-origin",
    signal,
    headers: {
      "X-CSRF-Token": csrfToken,
    },
  })

  if (response.status === 403 || response.status === 429) {
    let payload: { error?: string; message?: string }
    try {
      payload = (await response.json()) as { error?: string; message?: string }
    } catch {
      payload = {}
    }
    onEvent({
      event: "error",
      error: payload.error || (response.status === 429 ? "RateLimited" : "Forbidden"),
      message: payload.message,
    })
    return
  }

  if (!response.ok || !response.body) {
    throw new Error("Lookup request failed")
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""

  const abortReader = () => {
    void reader.cancel()
  }
  signal?.addEventListener("abort", abortReader, { once: true })

  try {
    while (true) {
      if (signal?.aborted) {
        return
      }
      const chunk = await reader.read()
      if (chunk.done) {
        break
      }
      buffer += decoder.decode(chunk.value, { stream: true })
      const lines = buffer.split("\n")
      buffer = lines.pop() ?? ""
      for (const line of lines) {
        const trimmed = line.trim()
        if (trimmed) {
          onEvent(JSON.parse(trimmed) as StreamEvent)
        }
      }
    }

    if (buffer.trim()) {
      onEvent(JSON.parse(buffer.trim()) as StreamEvent)
    }
  } finally {
    signal?.removeEventListener("abort", abortReader)
  }
}

export function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError"
}

export async function postAnalyze(formData: FormData): Promise<AnalyzeResult> {
  const response = await fetch("/analyze-password", {
    method: "POST",
    body: formData,
    credentials: "same-origin",
    headers: {
      "X-CSRF-Token": csrfToken,
    },
  })
  let payload: AnalyzeResult
  try {
    payload = (await response.json()) as AnalyzeResult
  } catch {
    payload = {}
  }
  if (response.status === 403 || response.status === 429) {
    return {
      error: payload.error || (response.status === 429 ? "RateLimited" : "Forbidden"),
      message: payload.message,
    }
  }
  if (!response.ok) {
    return { error: payload.error || "AnalyzeFailed", message: payload.message }
  }
  return payload
}

export async function postAnalyzeStream(
  formData: FormData,
  onEvent: (event: AnalyzeResult & { event?: string }) => void,
  signal?: AbortSignal
) {
  const response = await fetch("/analyze-password-stream", {
    method: "POST",
    body: formData,
    credentials: "same-origin",
    signal,
    headers: {
      "X-CSRF-Token": csrfToken,
    },
  })

  if (response.status === 403 || response.status === 429) {
    let payload: { error?: string; message?: string }
    try {
      payload = (await response.json()) as { error?: string; message?: string }
    } catch {
      payload = {}
    }
    onEvent({
      error: payload.error || (response.status === 429 ? "RateLimited" : "Forbidden"),
      message: payload.message,
    })
    return
  }

  if (!response.ok || !response.body) {
    throw new Error("Analyse request failed")
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""

  const abortReader = () => {
    void reader.cancel()
  }
  signal?.addEventListener("abort", abortReader, { once: true })

  try {
    while (true) {
      if (signal?.aborted) {
        return
      }
      const chunk = await reader.read()
      if (chunk.done) {
        break
      }
      buffer += decoder.decode(chunk.value, { stream: true })
      const lines = buffer.split("\n")
      buffer = lines.pop() ?? ""
      for (const line of lines) {
        const trimmed = line.trim()
        if (trimmed) {
          onEvent(JSON.parse(trimmed) as AnalyzeResult & { event?: string })
        }
      }
    }

    if (buffer.trim()) {
      onEvent(JSON.parse(buffer.trim()) as AnalyzeResult & { event?: string })
    }
  } finally {
    signal?.removeEventListener("abort", abortReader)
  }
}

export type ReverseHashResult = {
  found?: boolean
  plaintext?: string
  hashType?: string
  source?: string
  error?: string
  message?: string
}

export async function postReverseHash(hash: string, hashType?: string): Promise<ReverseHashResult> {
  const response = await fetch("/api/game/reverse-hash", {
    method: "POST",
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrfToken,
    },
    body: JSON.stringify({ hash, hashType: hashType || "" }),
  })
  let payload: ReverseHashResult
  try {
    payload = (await response.json()) as ReverseHashResult
  } catch {
    payload = {}
  }
  if (response.status === 403 || response.status === 429) {
    return {
      error: payload.error || (response.status === 429 ? "RateLimited" : "Forbidden"),
      message: payload.message,
    }
  }
  if (!response.ok) {
    return {
      error: payload.error || "ReverseFailed",
      message: payload.message || "Could not look up that hash.",
    }
  }
  return payload
}

export function appendLookupSettings(
  formData: FormData,
  settings: {
    hashScope: HashScope
    hashTypes: string[]
    lookupMode: LookupMode
    lookupSites: string[]
  }
) {
  formData.append("hashScope", settings.hashScope)
  formData.append("lookupMode", settings.lookupMode)
  if (settings.hashScope === "specific") {
    settings.hashTypes.forEach((hashType) => {
      formData.append("hashTypes[]", hashType)
    })
  }
  settings.lookupSites.forEach((siteId) => {
    formData.append("lookupSites[]", siteId)
  })
  if (!settings.lookupSites.length) {
    formData.append("lookupSites", "")
  }
}
