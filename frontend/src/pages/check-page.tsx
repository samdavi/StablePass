import { useRef, useState } from "react"
import { useLocation } from "react-router-dom"
import { EyeIcon, EyeOffIcon, SearchIcon, ShieldAlertIcon, ShieldCheckIcon, SquareIcon } from "lucide-react"
import { toast } from "sonner"

import { GuardedAction } from "@/components/guarded-action"
import { HowThisWorks } from "@/components/how-this-works"
import { LookupSettings } from "@/components/lookup-settings"
import { formatPasswordReport, PasswordReport } from "@/components/password-report"
import { ResultActions } from "@/components/result-actions"
import { SavePrintDialog } from "@/components/save-print-dialog"
import { StatusPane, type StatusLine } from "@/components/status-pane"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { passwordStrength } from "@/lib/password"

export function CheckPage() {
  const { hashTypes, lookupSites, ready } = useBootstrap()
  const { startLookup, stopLookup, clearLookup } = useLookupSession()
  const location = useLocation()
  const prefilledPassword = typeof (location.state as { password?: string } | null)?.password === "string"
    ? (location.state as { password: string }).password
    : ""
  const commonHashTypes = hashTypes.filter((item) => item.common).map((item) => item.id)
  const [password, setPassword] = useState(prefilledPassword)
  const [visible, setVisible] = useState(true)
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
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveMode, setSaveMode] = useState<"txt" | "print">("txt")
  const [label, setLabel] = useState("")
  const [includeReport, setIncludeReport] = useState(false)
  const missingPassword = !password
  const missingHashTypes = hashScope === "specific" && selectedHashTypes.length === 0
  const missingLookupSites = selectedLookupSites.length === 0
  const checkBlocked = missingPassword || missingHashTypes || missingLookupSites

  function markCheckInvalid() {
    setShowInvalid(true)
    if (!password) {
      setError(errorMessage("NoPasswordEntered"))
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

    const { controller, lookupId } = startLookup()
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
        setError(errorMessage(outcome.failed.error, outcome.failed.message))
        return
      }
      if (!outcome.completed) {
        setError(errorMessage())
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
      setError(errorMessage())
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
    const site = label.trim() || "Undefined"
    const status = result.passwordstatus === "Cracked" ? "Unsafe: found online" : "No match found"
    const report = includeReport ? `\r\n\r\n${formatPasswordReport(result, password)}` : ""
    const contents = `Label: ${site}\r\nPassword: ${password}\r\nCheck result: ${status}\r\nPassword Strength: ${result.passwordstrength || "-"}${report}`
    if (saveMode === "txt") {
      downloadTextFile(labeledFilename(site, "CheckedPassword"), contents)
    } else {
      const reportHtml = includeReport ? `<pre>${escapeHtml(formatPasswordReport(result, password))}</pre>` : ""
      printHtml(
        `<p><b>Label:</b> ${escapeHtml(site)}</p><p><b>Password:</b> ${escapeHtml(password)}</p><p><b>Check result:</b> ${escapeHtml(status)}</p><p><b>Strength:</b> ${escapeHtml(result.passwordstrength || "-")}</p>${reportHtml}`
      )
    }
    setSaveOpen(false)
    setLabel("")
  }

  const cracked = result?.passwordstatus === "Cracked"
  const checkedStrength = password ? passwordStrength(password) : ""
  const compliesWithBestPractices = checkedStrength === "Strong Password"
  const canExport = Boolean(result && password)

  return (
    <div className="grid gap-6">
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

      <Card className="form-widget animate-rise shadow-sm">
        <CardHeader>
          <CardTitle>Check a password</CardTitle>
          <CardDescription>The password is hashed for this check and is not stored.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6">
          <div className="grid gap-2">
            <Label htmlFor="check-secret" className={showInvalid && missingPassword ? "field-invalid" : undefined}>
              Password
            </Label>
            <div className="flex gap-2">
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
                className={`${visible ? "" : "password-mask"} ${showInvalid && missingPassword ? "field-invalid-input" : ""}`}
              />
              <Button type="button" variant="outline" size="icon" onClick={() => setVisible((current) => !current)} aria-label={visible ? "Hide password" : "Show password"}>
                {visible ? <EyeIcon /> : <EyeOffIcon />}
              </Button>
            </div>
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
            <GuardedAction blocked={!running && (!ready || checkBlocked)} onBlocked={markCheckInvalid}>
              <Button
                type="button"
                size="lg"
                className="h-11 w-full text-base disabled:pointer-events-none disabled:cursor-not-allowed"
                onClick={checkPassword}
                disabled={running || !ready || checkBlocked}
              >
                <SearchIcon />
                {running ? "Checking…" : "Check password"}
              </Button>
            </GuardedAction>
            {running ? (
              <Button type="button" variant="outline" size="lg" className="h-11 w-full text-base" onClick={stopCheck}>
                <SquareIcon />
                Stop
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <CardTitle>Check result</CardTitle>
          <CardDescription>
            Fast stops at the first leak. Complete checks every selected source. Either way, a confirmed match means the password should be replaced.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="flex items-stretch gap-2">
            <div
              className={`min-w-0 flex-1 rounded-2xl bg-muted px-4 py-5 font-mono text-lg break-all ${result && password && !visible && !running ? "password-mask" : ""}`}
            >
              {running ? "Pending check" : result && password ? password : "The password you check will appear here."}
            </div>
            <Button
              type="button"
              variant="ghost"
              className="h-auto min-h-[4.25rem] w-[4.25rem] shrink-0 rounded-2xl bg-muted text-foreground hover:bg-muted/80 [&_svg]:size-6"
              onClick={() => setVisible((current) => !current)}
              aria-label={visible ? "Hide password" : "Show password"}
            >
              {visible ? <EyeIcon className="size-6" /> : <EyeOffIcon className="size-6" />}
            </Button>
          </div>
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
            <p className="text-sm text-muted-foreground">{running ? "Pending check" : "-"}</p>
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
        </CardContent>
      </Card>
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Could not finish</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <StatusPane
        visible={running || lines.length > 0}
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
      {!(running || lines.length > 0) ? (
        <Card className="animate-rise shadow-sm">
          <CardHeader>
            <CardTitle>Lookup progress</CardTitle>
            <CardDescription>What happens during the check appears here after you start.</CardDescription>
          </CardHeader>
        </Card>
      ) : null}
      <PasswordReport result={result} plaintext={password} passwordVisible={visible} />

      <SavePrintDialog
        open={saveOpen}
        onOpenChange={setSaveOpen}
        mode={saveMode}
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
