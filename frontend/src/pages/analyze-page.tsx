import { useMemo, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { EyeIcon, EyeOffIcon, SearchIcon, ShieldCheckIcon, SparklesIcon } from "lucide-react"
import { toast } from "sonner"

import { GuardedAction } from "@/components/guarded-action"
import { HowThisWorks } from "@/components/how-this-works"
import { ResultActions } from "@/components/result-actions"
import { SavePrintDialog } from "@/components/save-print-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatAnalyzeReport } from "@/lib/analyze-report"
import { errorMessage, isAbortError, postAnalyzeStream, type AnalyzeResult } from "@/lib/api"
import { useBootstrap } from "@/lib/bootstrap"
import { downloadTextFile, escapeHtml, labeledFilename, printHtml } from "@/lib/export-result"
import { hashFieldsFromTypes } from "@/lib/hash-fields"
import { passwordLayoutRows, strengthTone } from "@/lib/password"

const PLACEHOLDER_COMPLIANCE = [
  { source: "NIST SP 800-63B-4", rule: "Length and blocklist checks" },
  { source: "OWASP Authentication Cheat Sheet", rule: "Minimum length when used on its own" },
  { source: "OWASP ASVS 5.0", rule: "Minimum and recommended length" },
  { source: "CISA", rule: "Long, random, and unique" },
  { source: "NCSC", rule: "Prefer a long passphrase" },
]

function formatUpdated(value?: string) {
  if (!value) {
    return "Last updated: -"
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return `Last updated: ${value}`
  }
  return `Last updated: ${date.toLocaleString("en-GB")}`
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

function VisibilityToggle({
  visible,
  onToggle,
  label,
}: {
  visible: boolean
  onToggle: () => void
  label: string
}) {
  return (
    <Button type="button" variant="outline" size="icon" onClick={onToggle} aria-label={visible ? `Hide ${label}` : `Show ${label}`}>
      {visible ? <EyeIcon /> : <EyeOffIcon />}
    </Button>
  )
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
          className={`min-w-0 flex-1 ${visible ? "" : "password-mask"} ${invalid ? "field-invalid-input" : ""}`}
        />
        <VisibilityToggle visible={visible} onToggle={toggleVisible} label={label.toLowerCase()} />
        {onCheck ? (
          <Button type="button" variant="outline" onClick={onCheck} disabled={!value}>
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
  const { guidelines, hashTypes, ready } = useBootstrap()
  const hashPlaceholders = hashFieldsFromTypes(hashTypes)
  const prefilledPassword = typeof (location.state as { password?: string } | null)?.password === "string"
    ? (location.state as { password: string }).password
    : ""
  const [password, setPassword] = useState(prefilledPassword)
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [salt, setSalt] = useState("")
  const [pepper, setPepper] = useState("")
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<AnalyzeResult | null>(null)
  const [error, setError] = useState("")
  const [showInvalid, setShowInvalid] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveMode, setSaveMode] = useState<"txt" | "print">("txt")
  const [label, setLabel] = useState("")
  const [includeReport, setIncludeReport] = useState(false)
  const missingPassword = !password

  const guidelineInfo = result?.guidelines || guidelines
  const passedCount = result?.compliance?.filter((item) => item.passed).length ?? 0
  const totalChecks = result?.compliance?.length ?? PLACEHOLDER_COMPLIANCE.length
  const hasResult = Boolean(result?.passwordstrength || result?.hashes?.length || result?.counts)
  const empty = !hasResult

  const summary = useMemo(() => {
    if (!result?.passwordstrength) {
      return running
        ? "The analysis is still in progress. Results will appear here when it finishes."
        : "This layout is what Analyse returns. Enter a password and click Analyse password to fill it in."
    }
    return result.strong
      ? "This password looks strong against the current published guidance."
      : "This password does not meet the current published guidance."
  }, [result, running])

  function markAnalyzeInvalid() {
    setShowInvalid(true)
    setError("Enter a password to analyse.")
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
    const collected: AnalyzeResult = {}
    try {
      let failed = false
      await postAnalyzeStream(
        formData,
        (payload) => {
          if (payload.error || payload.event === "error") {
            failed = true
            setResult(null)
            setError(errorMessage(payload.error, payload.message))
            return
          }
          Object.assign(collected, payload)
        },
        controller.signal
      )
      if (!failed) {
        setResult(collected)
      }
    } catch (caught) {
      if (!isAbortError(caught)) {
        setError("The password could not be analysed. Please try again.")
      }
    } finally {
      setRunning(false)
    }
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
    const site = label.trim() || "Undefined"
    const report = includeReport ? `\r\n\r\n${formatAnalyzeReport(result, password, salt, pepper)}` : ""
    const contents = `Label: ${site}\r\nPassword: ${password}\r\nPassword Strength: ${result.passwordstrength || "-"}${report}`
    if (saveMode === "txt") {
      downloadTextFile(labeledFilename(site, "AnalysedPassword"), contents)
    } else {
      const reportHtml = includeReport ? `<pre>${escapeHtml(formatAnalyzeReport(result, password, salt, pepper))}</pre>` : ""
      printHtml(
        `<p><b>Label:</b> ${escapeHtml(site)}</p><p><b>Password:</b> ${escapeHtml(password)}</p><p><b>Strength:</b> ${escapeHtml(result.passwordstrength || "-")}</p>${reportHtml}`
      )
    }
    setSaveOpen(false)
    setLabel("")
  }

  return (
    <div className="grid gap-6">
      <section className="animate-rise grid gap-3">
        <p className="text-sm font-medium text-primary">Password analyser</p>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
          See how your password stands up to attackers.
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Understand your password and whether it is safe from attackers. Enter a password, and optionally a salt and pepper, to inspect hashes, strength, storage examples, and whether it matches OWASP, NIST, CISA, and NCSC guidance. Leak lookups stay on Check.
        </p>
      </section>

      <HowThisWorks
        steps={[
          "Enter a password, and optionally a salt or pepper.",
          "See hashes, strength, and guideline checks.",
          "This page does not search rainbow tables. Use Check for leak lookup.",
        ]}
        note="The password is analysed for this request and is not stored."
      />

      <Card className="form-widget animate-rise shadow-sm">
        <CardHeader>
          <CardTitle>Analyse a password</CardTitle>
          <CardDescription>The password is analysed for this request and is not stored. Rainbow-table checks stay on the Check page.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <SecretField
            id="analyze-secret"
            label="Password"
            value={password}
            onChange={(value) => {
              setPassword(value)
              if (value) {
                setShowInvalid(false)
                if (error === "Enter a password to analyse.") {
                  setError("")
                }
              }
            }}
            placeholder="Enter the password to analyse"
            onCheck={goToCheck}
            invalid={showInvalid && missingPassword}
            visible={passwordVisible}
            onVisibleChange={setPasswordVisible}
          />
          <SecretField id="analyze-salt" label="Salt (optional)" value={salt} onChange={setSalt} placeholder="Unique salt stored with the hash" />
          <SecretField id="analyze-pepper" label="Pepper (optional)" value={pepper} onChange={setPepper} placeholder="Application secret stored separately" />
          <p className="text-sm text-muted-foreground">
            A salt is unique per password and can sit next to the hash. A pepper is a shared secret kept away from the password database.
          </p>
          <GuardedAction blocked={!running && (!ready || missingPassword)} onBlocked={markAnalyzeInvalid}>
            <Button
              type="button"
              size="lg"
              className="h-11 w-full text-base disabled:pointer-events-none disabled:cursor-not-allowed"
              onClick={analyze}
              disabled={running || !ready || missingPassword}
            >
              <ShieldCheckIcon />
              {running ? "Analysing…" : "Analyse password"}
            </Button>
          </GuardedAction>
        </CardContent>
      </Card>

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Could not analyse</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <CardTitle>Analysis result</CardTitle>
          <CardDescription>Copy, save, or print this analysis. Nothing is stored on the server.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex items-center gap-2">
            <div
              className={`min-w-0 flex-1 rounded-2xl bg-muted px-4 py-5 font-mono text-lg break-all ${hasResult && password && !passwordVisible && !running ? "password-mask" : ""}`}
            >
              {running ? "Pending check" : hasResult && password ? password : "The password you analyse will appear here."}
            </div>
            <VisibilityToggle
              visible={passwordVisible}
              onToggle={() => setPasswordVisible((current) => !current)}
              label="password"
            />
          </div>
          <Alert variant={result?.strong ? "default" : empty ? "default" : "destructive"}>
            <AlertTitle className={result?.passwordstrength ? strengthTone(result.passwordstrength) : "text-muted-foreground"}>
              {result?.passwordstrength || (running ? "Pending check" : "-")}
            </AlertTitle>
            <AlertDescription>{summary}</AlertDescription>
            {result && !result.strong ? (
              <div className="mt-3">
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
        </CardContent>
      </Card>

      <section className="grid gap-4">
          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <CardTitle>Overview</CardTitle>
              <CardDescription>
                {hasResult && result?.counts
                  ? `${passedCount} of ${totalChecks} guidance checks passed. Estimated entropy is ${result.entropyBits} bits.`
                  : "Length, character counts, unique characters, and entropy appear here after analysis."}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Stat label="Length" value={placeholder(result?.counts?.length)} muted={empty} />
              <Stat label="Unique characters" value={placeholder(result?.counts?.unique)} muted={empty} />
              <Stat label="UTF-8 bytes" value={placeholder(result?.counts?.bytesUtf8)} muted={empty} />
              <Stat label="Charset size" value={placeholder(result?.charsetSize)} muted={empty} />
              <Stat label="Lowercase" value={placeholder(result?.counts?.lowercase)} muted={empty} />
              <Stat label="Uppercase" value={placeholder(result?.counts?.uppercase)} muted={empty} />
              <Stat label="Numbers" value={placeholder(result?.counts?.numbers)} muted={empty} />
              <Stat label="Symbols" value={placeholder(result?.counts?.symbols)} muted={empty} />
              <Stat label="Spaces" value={placeholder(result?.counts?.spaces)} muted={empty} />
              <Stat label="Unicode" value={placeholder(result?.counts?.unicode)} muted={empty} />
            </CardContent>
          </Card>

          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <CardTitle>Findings</CardTitle>
              <CardDescription>{empty ? "Pattern checks stay blank until a password is analysed." : undefined}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {result?.findings ? (
                <>
                  <FindingBadge ok={!result.findings.commonPassword} label={result.findings.commonPassword ? "Common password" : "Not in the local common list"} />
                  <FindingBadge ok={!result.findings.sequence} label={result.findings.sequence ? `Sequence ${result.findings.sequence}` : "No simple sequence"} />
                  <FindingBadge ok={!result.findings.keyboardWalk} label={result.findings.keyboardWalk ? `Keyboard walk ${result.findings.keyboardWalk}` : "No keyboard walk"} />
                  <FindingBadge ok={!result.findings.repeated} label={result.findings.repeated ? `Repeated ${result.findings.repeated}` : "No repeated block"} />
                  <FindingBadge ok={!result.findings.dateLike} label={result.findings.dateLike ? "Contains a date or year" : "No obvious date"} />
                  <FindingBadge ok={!result.findings.onlyDigits} label={result.findings.onlyDigits ? "Digits only" : "Not digits only"} />
                </>
              ) : (
                <>
                  <Badge variant="secondary">Common-password check</Badge>
                  <Badge variant="secondary">Sequence check</Badge>
                  <Badge variant="secondary">Keyboard-walk check</Badge>
                  <Badge variant="secondary">Repeated-block check</Badge>
                  <Badge variant="secondary">Date check</Badge>
                  <Badge variant="secondary">Digits-only check</Badge>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <CardTitle>Compliance</CardTitle>
              <CardDescription>{formatUpdated(result?.guidelines?.lastUpdated || guidelineInfo?.lastUpdated)}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {(result?.compliance?.length ? result.compliance : PLACEHOLDER_COMPLIANCE.map((item) => ({ ...item, passed: false, detail: "-", url: "" }))).map((item) => (
                <div key={`${item.source}-${item.rule}`} className="rounded-xl border p-3">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Badge variant={result?.compliance?.length ? (item.passed ? "outline" : "destructive") : "secondary"}>
                      {result?.compliance?.length ? (item.passed ? "PASS" : "FAIL") : "-"}
                    </Badge>
                    {item.url ? (
                      <a className="text-sm font-medium underline-offset-4 hover:underline" href={item.url} target="_blank" rel="noreferrer">
                        {item.source}
                      </a>
                    ) : (
                      <span className="text-sm font-medium">{item.source}</span>
                    )}
                  </div>
                  <p className="text-sm">{item.rule}</p>
                  <p className="text-sm text-muted-foreground">{item.detail}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <CardTitle>Recommendations</CardTitle>
              <CardDescription>{empty ? "Advice for this password will be listed here." : undefined}</CardDescription>
            </CardHeader>
            <CardContent>
              {result?.recommendations?.length ? (
                <ul className="grid list-disc gap-2 pl-5 text-sm">
                  {result.recommendations.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">-</p>
              )}
            </CardContent>
          </Card>

          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <CardTitle>Guessing time</CardTitle>
              <CardDescription>{result?.crackTimes?.note || "Illustrative times for online and offline guessing appear here."}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              <Stat label="Online, throttled" value={placeholder(result?.crackTimes?.onlineThrottled)} muted={!result?.crackTimes} />
              <Stat label="Online, unthrottled" value={placeholder(result?.crackTimes?.onlineUnthrottled)} muted={!result?.crackTimes} />
              <Stat label="Offline fast hash" value={placeholder(result?.crackTimes?.offlineFastHash)} muted={!result?.crackTimes} />
              <Stat label="Offline slow hash" value={placeholder(result?.crackTimes?.offlineSlowHash)} muted={!result?.crackTimes} />
            </CardContent>
          </Card>

          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <CardTitle>Analysis details</CardTitle>
              <CardDescription>{formatUpdated(guidelineInfo?.lastUpdated)}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-1 text-sm text-muted-foreground">
              {(result?.guidelines?.sources || guidelineInfo?.sources)?.length ? (
                (result?.guidelines?.sources || guidelineInfo?.sources)?.map((source) => (
                  <p key={source.id}>
                    {source.ok ? "Fetched" : "Using bundled fallback"} ·{" "}
                    <a className="underline-offset-4 hover:underline" href={source.url} target="_blank" rel="noreferrer">
                      {source.name}
                    </a>
                  </p>
                ))
              ) : (
                <p>-</p>
              )}
            </CardContent>
          </Card>

          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <CardTitle>Hashes</CardTitle>
              <CardDescription>Fast hashes of the password alone. These are useful for identification, not for storing passwords.</CardDescription>
            </CardHeader>
            <CardContent>
              <HashList rows={result?.hashes} empty={!result?.hashes?.length} placeholders={hashPlaceholders} />
            </CardContent>
          </Card>

          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <CardTitle>Salt and pepper hashes</CardTitle>
              <CardDescription>
                {salt || pepper
                  ? "These show how the same password changes once a salt or pepper is added."
                  : "Add a salt or pepper to see extra hashes. This section stays visible so you know what will appear."}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              {result?.saltPepperHashes?.length ? (
                result.saltPepperHashes.map((item) => (
                  <div key={item.label} className="grid gap-2 rounded-xl border p-3">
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
                <div className="grid gap-2 rounded-xl border border-dashed p-3">
                  <p className="text-sm font-medium text-muted-foreground">
                    {running && (salt || pepper) ? "Pending check" : "Password + salt, salt + password, pepper variants, and HMAC examples"}
                  </p>
                  <p className="text-xs tracking-wide text-muted-foreground uppercase">SHA-256</p>
                  <p className="font-mono text-sm text-muted-foreground">-</p>
                  <p className="text-xs tracking-wide text-muted-foreground uppercase">SHA-512</p>
                  <p className="font-mono text-sm text-muted-foreground">-</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <CardTitle>Password storage hashes</CardTitle>
              <CardDescription>
                {result?.storageHashes
                  ? `${result.storageHashes.saltWasGeneratedForDemo ? "No salt was entered, so these storage examples use a demo salt." : "These storage examples use the salt you entered."}${result.storageHashes.pepperApplied ? " The pepper was mixed in before hashing." : ""}`
                  : "Slow storage hashes such as PBKDF2, scrypt, Argon2id, and bcrypt appear here. They can take a moment."}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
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
            </CardContent>
          </Card>

          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <CardTitle>Encodings and layout</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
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
            </CardContent>
          </Card>
      </section>

      <SavePrintDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        mode={saveMode}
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

function FindingBadge({ ok, label }: { ok: boolean; label: string }) {
  return <Badge variant={ok ? "outline" : "destructive"}>{label}</Badge>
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
