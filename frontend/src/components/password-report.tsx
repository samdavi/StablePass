import { Link } from "react-router-dom"

import type { AttemptResult, StreamEvent } from "@/lib/api"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { COMMON_HASH_IDS, HASH_FIELDS, type HashField } from "@/lib/hash-fields"
import { formatPasswordLayoutLines, passwordLayoutRows } from "@/lib/password"

type PasswordReportProps = {
  result: StreamEvent | null
  plaintext?: string
  passwordVisible?: boolean
}

export function selectedReportHashes(result: StreamEvent, hashFields: HashField[] = HASH_FIELDS) {
  const selectedIds = result.selectedHashTypes?.map((item) => item.id).filter(Boolean)
  if (selectedIds?.length) {
    return hashFields.filter((row) => selectedIds.includes(row.id))
  }
  if (result.hashScope === "all") {
    return hashFields
  }
  if (result.hashScope === "common" || !result.hashScope) {
    return hashFields.filter((row) => COMMON_HASH_IDS.includes(row.id))
  }
  return hashFields
}

export function PasswordReport({ result, plaintext, passwordVisible = true }: PasswordReportProps) {
  if (!result) {
    return (
      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <CardTitle>Password report</CardTitle>
          <CardDescription>Hashes, lookup results, and layout appear here after a run.</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const sites = result.lookup?.sites ?? []
  const attempts = result.attempts ?? []
  const visibleHashes = selectedReportHashes(result)
  const password = plaintext || result.password || ""
  const layoutRows = passwordLayoutRows(result.passwordcharactersorder, password)
  const showingSubset = visibleHashes.length < HASH_FIELDS.length

  return (
    <Accordion type="single" collapsible className="rounded-2xl border bg-card px-4 shadow-sm">
      <AccordionItem value="report">
        <AccordionTrigger>Password report</AccordionTrigger>
        <AccordionContent className="grid gap-4 pb-4">
          <ReportRow label="Password" value={password || "-"} masked={!passwordVisible && Boolean(password)} />
          <ReportRow label="Strength" value={result.passwordstrength || "-"} />
          <div>
            <p className="mb-2 text-sm font-medium">Lookup results</p>
            {sites.length ? (
              <ul className="grid gap-2">
                {sites.map((site, index) => (
                  <li key={`${site.site}-${site.hash_type}-${index}`} className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge variant={site.status === "found" ? "destructive" : site.status === "skipped" ? "secondary" : "outline"}>
                      {site.status === "found" ? "FAIL" : site.status === "skipped" ? "SKIP" : "PASS"}
                    </Badge>
                    <span>
                      {site.site} · {site.hash_type}: {site.detail}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No lookup results yet.</p>
            )}
          </div>
          {attempts.length ? <AttemptList attempts={attempts} /> : null}
          <div>
            <p className="mb-2 text-sm font-medium">Hashes</p>
            <p className="mb-2 text-sm text-muted-foreground">
              Showing the hash types selected for this run
              {result.hashScope ? ` (${result.hashScope === "all" ? "all hash types" : result.hashScope === "specific" ? "specific hash types" : "common hash types"})` : ""}
              .
            </p>
            <div className="grid gap-2">
              {visibleHashes.map((row) => (
                <ReportRow key={row.id} label={row.label} value={hashValue(result, row)} />
              ))}
            </div>
            {showingSubset ? (
              <div className="mt-3 rounded-xl border bg-muted/50 p-3 text-sm">
                <p>Need the full hash set, salt and pepper examples, or storage hashes?</p>
                <Button asChild variant="link" className="h-auto px-0">
                  <Link to="/analyse" state={{ password }}>
                    Check the Analyse page
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="mt-3 rounded-xl border bg-muted/50 p-3 text-sm">
                <p>Analyse can also show salt, pepper, storage hashes, and published guidance.</p>
                <Button asChild variant="link" className="h-auto px-0">
                  <Link to="/analyse" state={{ password }}>
                    Check the Analyse page
                  </Link>
                </Button>
              </div>
            )}
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Password characters</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <ReportRow label="Lowercase" value={countLabel(result.LowercaseCount)} />
              <ReportRow label="Uppercase" value={countLabel(result.UppercaseCount)} />
              <ReportRow label="Symbols" value={countLabel(result.SymbolCount)} />
              <ReportRow label="Numbers" value={countLabel(result.NumbersCount)} />
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Password layout</p>
            {layoutRows.length ? (
              <ol className="grid list-none gap-1 p-0 text-sm">
                {layoutRows.map((row, index) => (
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
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}

function AttemptList({ attempts }: { attempts: AttemptResult[] }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">Generation attempts</p>
      <ul className="grid gap-2">
        {attempts.map((attempt) => (
          <li key={attempt.attempt} className="text-sm">
            #{attempt.attempt} {attempt.result.toUpperCase()}: {attempt.password}
          </li>
        ))}
      </ul>
    </div>
  )
}

function ReportRow({ label, value, masked = false }: { label: string; value?: string; masked?: boolean }) {
  return (
    <div>
      <p className="text-xs tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className={`font-mono text-sm break-all ${masked ? "password-mask" : ""}`}>{value || "-"}</p>
    </div>
  )
}

function countLabel(value?: number) {
  return typeof value === "number" ? String(value) : "-"
}

function hashValue(result: StreamEvent, row: HashField) {
  const mapped = result.hashes?.[row.id]
  if (typeof mapped === "string" && mapped) {
    return mapped
  }
  const value = (result as Record<string, unknown>)[row.jsonKey]
  return typeof value === "string" ? value : undefined
}

export function formatPasswordReport(result: StreamEvent, plaintext?: string) {
  const visibleHashes = selectedReportHashes(result)
  const lines = [
    `Password: ${plaintext || result.password || "-"}`,
    `Password Strength: ${result.passwordstrength || "-"}`,
    "",
    "-- Hashes --",
    `Selected hash types for this run: ${visibleHashes.map((row) => row.label).join(", ") || "-"}`,
    ...visibleHashes.map((row) => `${row.label} Hash: ${hashValue(result, row) || "-"}`),
    "",
    "For the full hash set, salt and pepper examples, and storage hashes, check the Analyse page.",
    "",
    "-- Password Characters --",
    `Lowercase Characters: ${countLabel(result.LowercaseCount)}`,
    `Uppercase Characters: ${countLabel(result.UppercaseCount)}`,
    `Symbol Characters: ${countLabel(result.SymbolCount)}`,
    `Number Characters: ${countLabel(result.NumbersCount)}`,
    "",
    "-- Password Layout --",
    ...formatPasswordLayoutLines(result.passwordcharactersorder, plaintext || result.password || ""),
  ]
  return lines.join("\r\n")
}
