import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ShieldAlertIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { loadBreachStats, type BreachStats } from "@/lib/api"

function formatCount(value?: number) {
  if (value === undefined || value === null) {
    return "—"
  }
  return value.toLocaleString()
}

export function LeakStats({ compact = false }: { compact?: boolean }) {
  const [stats, setStats] = useState<BreachStats | null>(null)
  const [statsError, setStatsError] = useState("")

  useEffect(() => {
    loadBreachStats()
      .then(setStats)
      .catch(() =>
        setStatsError(
          compact
            ? "Live Have I Been Pwned figures could not be loaded."
            : "Live Have I Been Pwned figures could not be loaded. The cited reports below are not live.",
        ),
      )
  }, [compact])

  return (
    <Card className="animate-rise shadow-sm">
      <CardHeader>
        <ShieldAlertIcon className="mb-2 size-5 text-primary" />
        <CardTitle>This year’s leak figures</CardTitle>
        <CardDescription>
          {compact
            ? "A short live snapshot from Have I Been Pwned. The full figures and cited reports are on News."
            : "Live catalogue totals come from Have I Been Pwned when the public API responds. Report figures below are cited and are not live."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {stats?.live ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <StatTile
              label={`Account records added to HIBP in ${stats.year}`}
              value={formatCount(stats.addedThisYearAccounts)}
              detail={`across ${formatCount(stats.addedThisYear)} breaches`}
            />
            <StatTile
              label={`Password-breach accounts added in ${stats.year}`}
              value={formatCount(stats.passwordBreachAccountsAddedThisYear)}
              detail={`across ${formatCount(stats.passwordBreachesAddedThisYear)} breaches that included passwords`}
            />
            <StatTile
              label="Account records in the HIBP catalogue"
              value={formatCount(stats.catalogueAccounts)}
              detail={`across ${formatCount(stats.catalogueBreaches)} catalogued breaches`}
            />
            {compact ? null : (
              <>
                <StatTile
                  label={`Account records dated ${stats.year}`}
                  value={formatCount(stats.occurredThisYearAccounts)}
                  detail={`across ${formatCount(stats.occurredThisYear)} breaches`}
                />
                <StatTile
                  label="Catalogue accounts in password breaches"
                  value={formatCount(stats.passwordBreachAccounts)}
                  detail={`across ${formatCount(stats.passwordBreaches)} breaches that included passwords`}
                />
                <StatTile
                  label="Most recently added breach"
                  value={stats.latest?.name || "—"}
                  detail={stats.latest ? `${formatCount(stats.latest.pwnCount)} accounts · added ${stats.latest.addedDate?.slice(0, 10)}` : "Waiting for the catalogue"}
                />
              </>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {statsError || stats?.error || "Loading live Have I Been Pwned figures…"}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {stats?.note ||
            "Have I Been Pwned counts accounts loaded into each breach. Summing those counts is not a number of unique people or unique passwords."}{" "}
          Source:{" "}
          <a className="text-foreground underline-offset-4 hover:underline" href="https://haveibeenpwned.com/" target="_blank" rel="noreferrer">
            Have I Been Pwned
          </a>
          {stats?.fetchedAt ? ` · fetched ${new Date(stats.fetchedAt).toLocaleString("en-GB")}` : ""}.
          {stats?.stale ? " These live figures are from an earlier successful fetch." : ""}
        </p>

        {compact ? (
          <Button asChild variant="outline" className="w-fit">
            <Link to="/news">See the full leak figures</Link>
          </Button>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            <CitedStat
              title="3,064 U.S. data compromises through 30 September 2026"
              text="The Identity Theft Resource Center tracked 3,064 publicly reported compromises as of 30 September 2026, including 1,266 in Q3 alone. These figures are not live."
              source="ITRC Weekly Breach Breakdown, 16 October 2026"
              href="https://www.idtheftcenter.org/podcast/weekly-breach-breakdown-q3-2026-data-breaches/"
            />
            <CitedStat
              title="Over 573 million victim notices in the first nine months of 2026"
              text="ITRC reported over 573 million data-breach notices in the first nine months of 2026. In the first half of the year it tracked 1,803 compromises and an estimated 471.2 million victim notices. These figures are not live."
              source="ITRC, 22 July 2026 and 16 October 2026"
              href="https://www.idtheftcenter.org/post/mega-breaches-malicious-insiders-h1-2026-data-breach-report/"
            />
            <CitedStat
              title="Credentials appeared in 28% of breaches in the 2026 DBIR dataset"
              text="Verizon’s 2026 Data Breach Investigations Report examined more than 22,000 confirmed breaches. Credentials were present in 28% of breaches, and credential abuse was the first known access method in 13%. The report covers incidents from 1 November 2024 to 31 October 2025. These figures are not live."
              source="Verizon 2026 DBIR"
              href="https://www.verizon.com/business/resources/reports/dbir/"
            />
            <CitedStat
              title="Median 4% of users still use an already compromised password"
              text="In the Verizon 2026 DBIR dataset, the median share of users with an already compromised password was 4%, more than four times the share using a “weak” password. The median share reusing passwords, or sharing a password with others, was about 6%. These figures are not live."
              source="Verizon 2026 DBIR"
              href="https://www.verizon.com/business/resources/reports/dbir/"
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function StatTile({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl border p-3">
      <p className="text-xs tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight break-all">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
    </div>
  )
}

function CitedStat({ title, text, source, href }: { title: string; text: string; source: string; href: string }) {
  return (
    <div className="rounded-xl border p-3">
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      <a className="mt-2 inline-block text-sm underline-offset-4 hover:underline" href={href} target="_blank" rel="noreferrer">
        {source}
      </a>
    </div>
  )
}
