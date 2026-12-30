import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { CheckIcon, ShieldAlertIcon, ShieldCheckIcon, SparklesIcon, SquareIcon } from "lucide-react"
import { toast } from "sonner"

import { GuardedAction } from "@/components/guarded-action"
import { HowThisWorks } from "@/components/how-this-works"
import { LookupSettings } from "@/components/lookup-settings"
import { NumberStepper } from "@/components/number-stepper"
import { formatPasswordReport, PasswordReport } from "@/components/password-report"
import { ResultActions } from "@/components/result-actions"
import { SavePrintDialog } from "@/components/save-print-dialog"
import { StatusPane, type StatusLine } from "@/components/status-pane"
import { markTriedPasswordsStopped, TriedPasswords, type TriedPassword } from "@/components/tried-passwords"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  appendLookupSettings,
  errorMessage,
  isAbortError,
  postLookupStream,
  type HashScope,
  type LookupMode,
  type StreamEvent,
} from "@/lib/api"
import { useBootstrap } from "@/lib/bootstrap"
import { downloadTextFile, escapeHtml, labeledFilename, printHtml } from "@/lib/export-result"
import { useLookupSession } from "@/lib/lookup-session"
import { readStoredLookupSites, storeLookupSites } from "@/lib/lookup-sites"
import { formatLookupSourceList, publicLookupSourceNames } from "@/lib/lookup-sources"
import {
  passwordStrength,
  passwordStrengthReasons,
  previewPasswordFromSettings,
  recommendedSettings,
  recommendedSettingsSource,
  settingsStrengthReasons,
  strengthTone,
  type CharacterPreference,
  type GenerateSettings,
  type StrengthReason,
} from "@/lib/password"

const characterOptions: CharacterPreference[] = ["Lowercase", "Uppercase", "Symbols", "Numbers"]

export function GeneratePage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { hashTypes, lookupSites, maxGenerationAttempts, ready } = useBootstrap()
  const { startLookup, stopLookup, clearLookup } = useLookupSession()
  const attemptLimit = maxGenerationAttempts || 10
  const commonHashTypes = hashTypes.filter((item) => item.common).map((item) => item.id)
  const [length, setLength] = useState(15)
  const [preferences, setPreferences] = useState<CharacterPreference[]>([])
  const [minimums, setMinimums] = useState(recommendedSettings.minimums)
  const [showInvalid, setShowInvalid] = useState(false)
  const [hashScope, setHashScope] = useState<HashScope>("common")
  const [selectedHashTypes, setSelectedHashTypes] = useState<string[]>([])
  const [lookupMode, setLookupMode] = useState<LookupMode>("strict")
  const lookupSiteIds = lookupSites.map((site) => site.id)
  const lookupSourceNames = publicLookupSourceNames(lookupSites)
  const lookupSourceCount = lookupSourceNames.length
  const [selectedLookupSites, setSelectedLookupSites] = useState<string[]>(() => readStoredLookupSites(lookupSiteIds))
  const [running, setRunning] = useState(false)
  const runningRef = useRef(false)
  const [progress, setProgress] = useState(0)
  const completedChecksRef = useRef(0)
  const [statusTitle, setStatusTitle] = useState("Preparing lookup")
  const [statusSubtitle, setStatusSubtitle] = useState("Waiting to start")
  const [triedPasswords, setTriedPasswords] = useState<TriedPassword[]>([])
  const [lines, setLines] = useState<StatusLine[]>([])
  const [result, setResult] = useState<StreamEvent | null>(null)
  const [error, setError] = useState("")
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveMode, setSaveMode] = useState<"txt" | "print">("txt")
  const [label, setLabel] = useState("")
  const [includeReport, setIncludeReport] = useState(false)

  const previewPassword = result?.password || previewPasswordFromSettings(length, preferences)
  const previewStrength = preferences.length ? passwordStrength(previewPassword) : "NA"
  const missingTypes = preferences.length === 0
  const missingHashTypes = hashScope === "specific" && selectedHashTypes.length === 0
  const missingLookupSites = selectedLookupSites.length === 0
  const generateBlocked = missingTypes || missingHashTypes || missingLookupSites
  const generatedStrength = result?.password ? passwordStrength(result.password) : ""
  const compliesWithBestPractices = generatedStrength === "Strong Password"
  const strengthReasons = useMemo(() => {
    if (result?.password) {
      return passwordStrengthReasons(result.password)
    }
    if (!preferences.length) {
      return []
    }
    return settingsStrengthReasons(length, preferences, minimums)
  }, [length, minimums, preferences, result?.password])

  useEffect(() => {
    if (!(location.state as { generateStrong?: boolean } | null)?.generateStrong) {
      return
    }
    applyRecommended()
    navigate(".", { replace: true, state: {} })
    toast.success("Recommended settings applied. Generate a strong password when you are ready.")
    // Apply recommended settings once when Analyze asks for a new strong password.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function applyRecommended() {
    setLength(recommendedSettings.length)
    setPreferences(recommendedSettings.preferences)
    setMinimums(recommendedSettings.minimums)
    setShowInvalid(false)
    setError("")
  }

  function markGenerateInvalid() {
    setShowInvalid(true)
    if (!preferences.length) {
      setError("Choose at least one character type before generating a password.")
      return
    }
    if (hashScope === "specific" && !selectedHashTypes.length) {
      setError(errorMessage("NoHashTypes"))
      return
    }
    if (!selectedLookupSites.length) {
      setError(errorMessage("NoLookupSites"))
    }
  }

  async function generate(override?: GenerateSettings) {
    if (runningRef.current) return
    const nextLength = override?.length ?? length
    const nextPreferences = override?.preferences ?? preferences
    const nextMinimums = override?.minimums ?? minimums
    if (!nextPreferences.length) {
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

    const { controller, lookupId } = startLookup()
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
    nextPreferences.forEach((preference) => formData.append("Passwordpreferences[]", preference))
    formData.append("PasswordLength", String(nextLength))
    characterOptions.forEach((option) => {
      formData.append("PasswordCharactersAmount[]", String(nextPreferences.includes(option) ? nextMinimums[option] : 0))
    })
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
        if (event.event === "attempt_start" && event.password) {
          const attempt = event.attempt || 1
          completedChecksRef.current = 0
          setProgress(0)
          setTriedPasswords((current) => [
            ...current.filter((item) => item.attempt !== attempt),
            { attempt, password: event.password || "", status: "checking" },
          ])
        }
        if (event.event === "attempt_result" && event.password) {
          const attempt = event.attempt || 1
          const accepted = event.result === "pass"
          const matchDetail = event.matches?.length
            ? `Matched on ${event.matches.map((item) => `${item.site}${item.hash_type ? ` (${item.hash_type})` : ""}`).join(", ")}.`
            : accepted
              ? "Cleared the sites that responded."
              : "This password was not accepted."
          setTriedPasswords((current) => [
            ...current.filter((item) => item.attempt !== attempt),
            {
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
        setError(errorMessage(outcome.failed.error, outcome.failed.message))
        setStatusTitle(
          outcome.failed.error === "NoSafePasswordFound"
            ? `Stopped after ${attemptLimit} failed passwords`
            : "Lookup stopped"
        )
        return
      }
      if (!outcome.completed) {
        setError(errorMessage())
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
      setError(errorMessage())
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
    const site = label.trim() || "Undefined"
    const report = includeReport ? `\r\n\r\n${formatPasswordReport(result, result.password)}` : ""
    const contents = `Label: ${site}\r\nPassword: ${result.password}\r\nPassword Strength: ${result.passwordstrength}${report}`
    if (saveMode === "txt") {
      downloadTextFile(labeledFilename(site, "GeneratedPassword"), contents)
    } else {
      const reportHtml = includeReport
        ? `<pre>${escapeHtml(formatPasswordReport(result, result.password))}</pre>`
        : ""
      printHtml(
        `<p><b>Label:</b> ${escapeHtml(site)}</p><p><b>Password:</b> ${escapeHtml(result.password)}</p><p><b>Strength:</b> ${escapeHtml(result.passwordstrength || "-")}</p>${reportHtml}`
      )
    }
    setSaveOpen(false)
    setLabel("")
  }

  return (
    <div className="grid gap-6">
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
          "You choose password generate settings.",
          "We hash the candidate.",
          `We look through ${lookupSourceCount} popular leak and rainbow-table source${lookupSourceCount === 1 ? "" : "s"}: ${formatLookupSourceList(lookupSourceNames)}.`,
          "If it is cracked or found, we discard it.",
          "If it is not found, we show it to you.",
        ]}
        note="The password is not stored. Sites that time out are skipped. Fast stops at the first match; Complete checks every selected source."
      />

      <Card className="form-widget animate-rise shadow-sm">
        <CardHeader>
          <CardTitle>Password generate settings</CardTitle>
          <CardDescription>
            Choose the length, character mix, and lookup options, then generate.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid min-w-0 gap-6">
          <div className="grid gap-3">
            <Button size="lg" className="h-auto min-h-11 w-full whitespace-normal px-4 py-2 text-base shadow-sm" onClick={applyRecommended}>
              <SparklesIcon />
              Use {recommendedSettingsSource.label} recommended settings
            </Button>
            <p className="text-sm text-muted-foreground">
              {recommendedSettingsSource.summary} Recommended settings turn on every character type: 15 characters, with lowercase, uppercase, numbers, and symbols.
            </p>
            {result?.passwordstrength && !running ? (
              <div className="grid gap-2">
                <p className={`text-sm font-medium ${strengthTone(result.passwordstrength)}`}>{result.passwordstrength}</p>
                <StrengthReasonList reasons={passwordStrengthReasons(result.password || "")} fromPassword />
              </div>
            ) : (
              <div className="grid gap-1">
                <p className="text-sm font-medium">Estimated strength</p>
                <p className={`text-lg font-medium ${strengthTone(previewStrength)}`}>{previewStrength}</p>
                {preferences.length ? (
                  <StrengthReasonList reasons={strengthReasons} fromPassword={false} />
                ) : (
                  <p className="text-sm text-muted-foreground">missing</p>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="length">Length</Label>
              <span className="text-sm tabular-nums">{length}</span>
            </div>
            <Slider
              id="length"
              min={8}
              max={128}
              step={1}
              value={[length]}
              onValueChange={(value) => setLength(value[0] ?? 15)}
            />
            <p className="text-sm text-muted-foreground">
              Longer passwords are harder to reverse. {recommendedSettingsSource.summary}
            </p>
          </div>

          <div className="grid gap-3">
            <Label className={showInvalid && missingTypes ? "field-invalid" : undefined}>Character types</Label>
            <ToggleGroup
              type="multiple"
              value={preferences}
              onValueChange={(value) => {
                setPreferences(value as CharacterPreference[])
                if ((value as CharacterPreference[]).length) {
                  setShowInvalid(false)
                }
              }}
              className={`flex flex-wrap justify-start gap-2 ${showInvalid && missingTypes ? "rounded-xl ring-2 ring-destructive/50 p-1" : ""}`}
              variant="outline"
            >
              {characterOptions.map((option) => {
                const selected = preferences.includes(option)
                return (
                  <ToggleGroupItem
                    key={option}
                    value={option}
                    className="character-type-toggle rounded-full px-4"
                    aria-pressed={selected}
                  >
                    {selected ? <CheckIcon className="size-3.5" /> : null}
                    {option}
                  </ToggleGroupItem>
                )
              })}
            </ToggleGroup>
          </div>

          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            {characterOptions.map((option) => (
              <div key={option} className="grid min-w-0 gap-1">
                <Label htmlFor={`min-${option}`}>Minimum {option.toLowerCase()}</Label>
                <NumberStepper
                  id={`min-${option}`}
                  min={0}
                  max={length}
                  disabled={!preferences.includes(option)}
                  increaseLabel={`Increase minimum ${option.toLowerCase()}`}
                  decreaseLabel={`Decrease minimum ${option.toLowerCase()}`}
                  value={minimums[option]}
                  onChange={(value) =>
                    setMinimums((current) => ({
                      ...current,
                      [option]: value,
                    }))
                  }
                />
              </div>
            ))}
          </div>

          <LookupSettings
            hashTypes={hashTypes}
            lookupSites={lookupSites}
            hashScope={hashScope}
            selectedHashTypes={selectedHashTypes}
            selectedLookupSites={selectedLookupSites}
            lookupMode={lookupMode}
            disabled={running}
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

          <div className="grid gap-2">
            <GuardedAction blocked={!running && (!ready || generateBlocked)} onBlocked={markGenerateInvalid}>
              <Button
                type="button"
                size="lg"
                className="h-11 w-full text-base disabled:pointer-events-none disabled:cursor-not-allowed"
                onClick={() => generate()}
                disabled={running || !ready || generateBlocked}
              >
                <SparklesIcon />
                {running ? "Generating…" : "Generate password"}
              </Button>
            </GuardedAction>
            {running ? (
              <Button type="button" variant="outline" size="lg" className="h-11 w-full text-base" onClick={stopGenerate}>
                <SquareIcon />
                Stop
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <CardTitle>Your password</CardTitle>
          <CardDescription>Copy it into a password manager. Nothing is stored on the server.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="rounded-2xl bg-muted px-4 py-5 font-mono text-lg break-all">
            {running ? "Pending check" : result?.password || "Your generated password will appear here."}
          </div>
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
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{running ? "Pending check" : "-"}</p>
          )}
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
        </CardContent>
      </Card>
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>{error.includes(`${attemptLimit} passwords`) ? "Password settings are too weak" : "Could not finish"}</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <StatusPane
        visible={running || lines.length > 0 || triedPasswords.length > 0}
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
      {!(running || lines.length > 0 || triedPasswords.length > 0) ? (
        <Card className="animate-rise shadow-sm">
          <CardHeader>
            <CardTitle>Lookup progress</CardTitle>
            <CardDescription>Status, site checks, and tried passwords appear here while Generate is running.</CardDescription>
          </CardHeader>
        </Card>
      ) : null}
      <PasswordReport result={result} plaintext={result?.password} />

      <SavePrintDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        mode={saveMode}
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

function StrengthReasonList({ reasons, fromPassword }: { reasons: StrengthReason[]; fromPassword: boolean }) {
  if (!reasons.length) {
    return null
  }
  return (
    <div className="grid gap-1.5">
      <p className="text-sm text-muted-foreground">
        {fromPassword
          ? "These reasons come from the generated password."
          : "These reasons come from the length and character settings currently selected."}
      </p>
      <ul className="grid gap-1 text-sm">
        {reasons.map((reason) => (
          <li key={reason.text} className={reason.ok ? "text-muted-foreground" : "text-destructive"}>
            {reason.ok ? "Has" : "Needs"}: {reason.text}
          </li>
        ))}
      </ul>
    </div>
  )
}
