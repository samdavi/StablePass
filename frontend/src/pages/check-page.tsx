import { useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import { ChevronDownIcon, ChevronUpIcon, EyeIcon, EyeOffIcon, SearchIcon, ShieldAlertIcon, ShieldCheckIcon, SquareIcon } from "lucide-react"
import { toast } from "sonner"

import { GuardedAction } from "@/components/guarded-action"
import { HowThisWorks } from "@/components/how-this-works"
import { LookupSettings } from "@/components/lookup-settings"
import { formatPasswordReport } from "@/components/password-report"
import { ResultActions } from "@/components/result-actions"
import { SavePrintDialog, type ExportFormat } from "@/components/save-print-dialog"
import { StatusPane, type StatusLine } from "@/components/status-pane"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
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
import { useLookupSession } from "@/lib/lookup-session"
import { readStoredLookupSites, storeLookupSites } from "@/lib/lookup-sites"
import { formatLookupSourceList, publicLookupSourceNames } from "@/lib/lookup-sources"
import { passwordStrength } from "@/lib/password"

export function CheckPage() {
  const { hashTypes, lookupSites, ready } = useBootstrap()
  const { startLookup, stopLookup, clearLookup } = useLookupSession()
  const location = useLocation()
  const navigate = useNavigate()
  const prefilledPassword = typeof (location.state as { password?: string } | null)?.password === "string"
    ? (location.state as { password: string }).password
    : ""
  const commonHashTypes = hashTypes.filter((item) => item.common).map((item) => item.id)
  const [password, setPassword] = useState(prefilledPassword)
  const [visible, setVisible] = useState(false)
  const [hashScope, setHashScope] = useState<HashScope>("common")
  const [selectedHashTypes, setSelectedHashTypes] = useState<string[]>([])
  const [lookupMode, setLookupMode] = useState<LookupMode>("strict")
  const lookupSiteIds = lookupSites.map((site) => site.id)
  const lookupSourceNames = publicLookupSourceNames(lookupSites)
  const lookupSourceCount = lookupSourceNames.length
  const [selectedLookupSites, setSelectedLookupSites] = useState<string[]>(() => readStoredLookupSites(lookupSiteIds))
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(0)
  const completedChecksRef = useRef(0)
  const [statusTitle, setStatusTitle] = useState("Preparing lookup")
  const [statusSubtitle, setStatusSubtitle] = useState("Waiting to start")
  const [lines, setLines] = useState<StatusLine[]>([])
  const [result, setResult] = useState<StreamEvent | null>(null)
  const [error, setError] = useState("")
  const [showInvalid, setShowInvalid] = useState(false)
  const [lookupOptionsOpen, setLookupOptionsOpen] = useState(false)
  const [progressOpen, setProgressOpen] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveMode, setSaveMode] = useState<"txt" | "print">("txt")
  const [exportFormat, setExportFormat] = useState<ExportFormat>("pdf")
  const [label, setLabel] = useState("")
  const [includeReport, setIncludeReport] = useState(true)
  const missingPassword = !password
  const missingHashTypes = hashScope === "specific" && selectedHashTypes.length === 0
  const missingLookupSites = selectedLookupSites.length === 0
  const checkBlocked = missingPassword || missingHashTypes || missingLookupSites

  const [errorHeading, setErrorHeading] = useState("Could not finish")

  function showError(message: string, title = "Could not finish") {
    setError(message)
    setErrorHeading(title)
    if (message) {
      toast.error(title, { description: message, duration: 6000 })
    }
  }

  function markCheckInvalid() {
    setShowInvalid(true)
    if (!password) {
      showError(errorMessage("NoPasswordEntered"))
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

  async function checkPassword() {
    if (!password) {
      markCheckInvalid()
      return
    }
    if (hashScope === "specific" && !selectedHashTypes.length) {
      markCheckInvalid()
      return
    }
    if (!selectedLookupSites.length) {
      markCheckInvalid()
      return
    }

    const { controller, lookupId } = await startLookup()
    setRunning(true)
    setShowInvalid(false)
    setError("")
    setResult(null)
    setLines([])
    setProgress(0)
    completedChecksRef.current = 0
    setStatusTitle("Checking password")
    setStatusSubtitle("Searching public leak and hash lookup sources")

    const formData = new FormData()
    formData.append("passwordcheckerinput", password)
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
      await postLookupStream("/processchecker-stream", formData, (event) => {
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
        if (event.event === "site_start" || event.event === "site_result") {
          const total = event.site_total || 1
          if (event.event === "site_result") {
            completedChecksRef.current += 1
            setProgress(Math.round((completedChecksRef.current / total) * 100))
          }
          setStatusTitle(`Checking ${completedChecksRef.current} of ${total}`)
          setStatusSubtitle(`${event.site || "Lookup"} · ${event.hash_type || ""}`)
        }
      }, controller.signal)

      if (controller.signal.aborted || outcome.failed?.error === "Stopped") {
        setStatusTitle("Lookup stopped")
        setStatusSubtitle("This lookup was stopped. You can start another one.")
        return
      }
      if (outcome.failed) {
        showError(errorMessage(outcome.failed.error, outcome.failed.message), errorTitle(outcome.failed.error))
        return
      }
      if (!outcome.completed) {
        showError(errorMessage())
        return
      }
      setResult(outcome.completed)
      setProgress(100)
      setStatusTitle(outcome.completed.passwordstatus === "Cracked" ? "Check finished: unsafe" : "Check finished: no matches")
      setStatusSubtitle(
        outcome.completed.passwordstatus === "Cracked"
          ? "This password was found online and should be replaced."
          : "No match was found on the sources that responded."
      )
    } catch (error) {
      if (isAbortError(error) || controller.signal.aborted) {
        setStatusTitle("Lookup stopped")
        setStatusSubtitle("This lookup was stopped. You can start another one.")
        return
      }
      showError(errorMessage())
    } finally {
      clearLookup()
      setRunning(false)
    }
  }

  function stopCheck() {
    stopLookup()
    setStatusTitle("Lookup stopped")
    setStatusSubtitle("This lookup was stopped. You can start another one.")
    setError("")
  }

  function updateSelectedLookupSites(siteIds: string[]) {
    setSelectedLookupSites(siteIds)
    storeLookupSites(siteIds)
  }

  async function copyPassword() {
    if (!password) return
    await navigator.clipboard.writeText(password)
    toast.success("Password copied")
  }

  function exportPassword() {
    if (!result || !password) return
    const site = label.trim() || "StablePass"
    if (saveMode === "print" || exportFormat === "pdf") {
      printHtml(
        buildStyledReportHtml({
          reportKind: "Password Leak Check",
          label: site,
          password,
          strength: result.passwordstrength,
          leakStatus: result.passwordstatus === "Cracked" ? "cracked" : "safe",
          leakMatches: result.matches || result.lookup?.matches || [],
          analysis: result.analysis,
          includeFullReport: includeReport,
        })
      )
    } else {
      const status = result.passwordstatus === "Cracked" ? "Unsafe: found online" : "No match found"
      const report = includeReport
        ? result.analysis
          ? `\r\n\r\n${formatAnalyzeReport(result.analysis, password)}`
          : `\r\n\r\n${formatPasswordReport(result, password)}`
        : ""
      const contents = `Label: ${site}\r\nPassword: ${password}\r\nCheck result: ${status}\r\nPassword Strength: ${result.passwordstrength || "-"}${report}`
      downloadTextFile(labeledFilename(site, "CheckedPassword"), contents)
    }
    setSaveOpen(false)
    setLabel("")
  }

  const cracked = result?.passwordstatus === "Cracked"
  const checkedStrength = password ? passwordStrength(password) : ""
  const compliesWithBestPractices = checkedStrength === "Strong Password"
  const canExport = Boolean(result && password)

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      <section className="animate-rise grid gap-3">
        <p className="text-sm font-medium text-primary">Leaked password checker</p>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
          Check whether your current passwords are useful to attackers.
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Enter a password you already use to see if an attacker can steal or reverse it from public leak and hash-lookup sources. If a match is found, replace the password.
        </p>
      </section>

      <HowThisWorks
        steps={[
          "You enter your password.",
          "We hash it.",
          `We search the same ${lookupSourceCount} public source${lookupSourceCount === 1 ? "" : "s"}: ${formatLookupSourceList(lookupSourceNames)}.`,
          "We tell you if attackers could find it.",
        ]}
        note="The password is not stored. Sites that time out are skipped. Fast stops at the first match; Complete checks every selected source."
      />

      <Card className="animate-rise min-w-0 shadow-sm">
        <CardHeader>
          <CardTitle>Check a password</CardTitle>
          <CardDescription>
            The password is hashed for this check and is not stored. Fast stops at the first leak; Complete checks every selected source.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid min-w-0 grid-cols-1 gap-5">
          <div className="grid min-w-0 grid-cols-1 gap-2">
            <Label htmlFor="check-secret" className={showInvalid && missingPassword ? "field-invalid" : undefined}>
              Password
            </Label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Input
                  id="check-secret"
                  name="stablepass-check-secret"
                  type="text"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    if (event.target.value) {
                      setShowInvalid(false)
                      if (error === errorMessage("NoPasswordEntered")) {
                        setError("")
                      }
                    }
                  }}
                  placeholder="Enter the password to check"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  aria-invalid={showInvalid && missingPassword}
                  className={`h-11 w-full pr-10 font-mono text-base placeholder:font-sans placeholder:text-sm ${visible ? "" : "password-mask"} ${showInvalid && missingPassword ? "field-invalid-input" : ""}`}
                />
                <button
                  type="button"
                  onClick={() => setVisible((current) => !current)}
                  aria-label={visible ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {visible ? <EyeIcon className="size-4" /> : <EyeOffIcon className="size-4" />}
                </button>
              </div>
              <div className="flex flex-wrap shrink-0 gap-2">
                <GuardedAction blocked={!running && (!ready || checkBlocked)} onBlocked={markCheckInvalid}>
                  <Button
                    type="button"
                    size="lg"
                    className="h-11 w-full px-5 text-base sm:w-auto disabled:pointer-events-none disabled:cursor-not-allowed"
                    onClick={checkPassword}
                    disabled={running || !ready || checkBlocked}
                  >
                    <SearchIcon />
                    {running ? "Checking…" : "Check password"}
                  </Button>
                </GuardedAction>
                {running ? (
                  <Button type="button" variant="outline" size="lg" className="h-11 px-4 text-base" onClick={stopCheck}>
                    <SquareIcon />
                    Stop
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="h-11 px-4 text-base"
                  disabled={!password || running}
                  onClick={() =>
                    navigate("/analyse", {
                      state: { password, analysis: result?.analysis },
                    })
                  }
                >
                  <ShieldCheckIcon />
                  Analyse
                </Button>
              </div>
            </div>
          </div>

          {error ? (
            <Alert variant="destructive">
              <ShieldAlertIcon />
              <AlertTitle>{errorHeading}</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}

          {result ? (
            <div className="grid gap-3">
              <Alert variant={cracked ? "destructive" : "success"}>
                {cracked ? <ShieldAlertIcon /> : <ShieldCheckIcon />}
                <AlertTitle>
                  {cracked
                    ? "This password is not safe to use"
                    : "This password was not found in rainbow tables and is safe to use"}
                </AlertTitle>
                <AlertDescription>
                  {cracked
                    ? "The hash was found online. Replace this password with a newly generated one."
                    : "The sources that responded did not reverse this password. Skipped sites are listed below."}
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
            <p className="text-sm text-muted-foreground">
              {running ? "Checking against public leak and rainbow-table sources…" : "Enter a password and click Check password to see the result here."}
            </p>
          )}

          <ResultActions
            disabled={!canExport}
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
                    {running || lines.length > 0 ? statusTitle : "Lookup progress"}
                  </p>
                  <p className="text-xs text-muted-foreground sm:truncate">
                    {running || lines.length > 0
                      ? statusSubtitle
                      : "Site checks and live lookup details run here when you check a password."}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {running || lines.length > 0 ? (
                    <span className="text-xs tabular-nums text-muted-foreground">{Math.round(progress)}%</span>
                  ) : null}
                  {progressOpen ? (
                    <ChevronUpIcon className="size-4 text-muted-foreground" />
                  ) : (
                    <ChevronDownIcon className="size-4 text-muted-foreground" />
                  )}
                </div>
              </div>
              {running || lines.length > 0 ? <Progress value={progress} className="h-1.5" /> : null}
            </button>
            {progressOpen ? (
              <div className="border-t p-3">
                {running || lines.length > 0 ? (
                  <StatusPane
                    visible
                    title={statusTitle}
                    subtitle={statusSubtitle}
                    progress={progress}
                    lines={lines}
                    action={
                      running ? (
                        <Button type="button" variant="outline" className="w-full" onClick={stopCheck}>
                          <SquareIcon />
                          Stop
                        </Button>
                      ) : null
                    }
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Click Check password above to watch live rainbow-table and breach checks here.
                  </p>
                )}
              </div>
            ) : null}
          </div>

          <div className={`rounded-xl border ${showInvalid && (missingHashTypes || missingLookupSites) ? "ring-2 ring-destructive/50" : ""}`}>
            <button
              type="button"
              onClick={() => setLookupOptionsOpen((current) => !current)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">Customise search &amp; hash types</p>
                <p className="text-xs text-muted-foreground">Choose Fast vs Complete mode, hash algorithms, and lookup sources</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={missingHashTypes || missingLookupSites ? "destructive" : "outline"} className="shrink-0">
                  {hashScope === "common" ? "Common" : hashScope === "all" ? "All" : `${selectedHashTypes.length} hashes`} · {selectedLookupSites.length}/{lookupSites.length} sites · {lookupMode === "strict" ? "Fast" : "Complete"}
                </Badge>
                {lookupOptionsOpen ? <ChevronUpIcon className="size-4 text-muted-foreground" /> : <ChevronDownIcon className="size-4 text-muted-foreground" />}
              </div>
            </button>
            {lookupOptionsOpen ? (
              <div className="border-t p-4">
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
        idPrefix="check"
      />
    </div>
  )
}
