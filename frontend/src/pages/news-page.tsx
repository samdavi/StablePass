import { useEffect, useMemo, useState } from "react"
import { ExternalLinkIcon, NewspaperIcon, ShieldAlertIcon } from "lucide-react"

import { LeakStats } from "@/components/leak-stats"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { loadNews, type NewsHeadline, type NewsPayload } from "@/lib/api"
import { formatNewsDate } from "@/lib/news"

export function NewsPage() {
  const [payload, setPayload] = useState<NewsPayload | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    loadNews()
      .then((next) => {
        if (!cancelled) {
          setPayload(next)
          setError("")
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPayload(null)
          setError("The news feed could not be loaded. Please try again later.")
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const headlines = useMemo(() => payload?.headlines ?? [], [payload])
  const hibpBiggest = useMemo(() => payload?.hibpBiggest ?? [], [payload])
  const newsBiggest = useMemo(() => payload?.newsBiggest ?? [], [payload])
  const year = payload?.biggestYear ?? new Date().getFullYear()

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      <section className="animate-rise grid gap-3">
        <p className="text-sm font-medium text-primary">News</p>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
          Breach and password leak headlines.
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          This year’s leak figures sit at the top. Live catalogue totals come from Have I Been Pwned when the public
          API responds. Cited report figures are not live. Latest headlines come from public RSS feeds. Biggest
          publicly available leaks come from Have I Been Pwned. Biggest news leak headlines come from the other news
          sources. StablePass does not invent breaches or headlines. Open an item to read it on the original site.
        </p>
      </section>

      <LeakStats />

      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Could not load news</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {payload?.stale ? (
        <Alert>
          <AlertTitle>Showing the last saved feed</AlertTitle>
          <AlertDescription>Live feeds did not respond, so these are the most recent headlines StablePass already had.</AlertDescription>
        </Alert>
      ) : null}

      {payload && !error ? (
        <>
          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <ShieldAlertIcon className="mb-2 size-5 text-primary" />
              <CardTitle>Biggest publicly available leaks of {year}</CardTitle>
              <CardDescription>
                {payload.hibpBiggestNote ||
                  `Have I Been Pwned catalogue breaches added or dated in ${year}, ranked by account count.`}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              {payload.hibpLive === false ? (
                <Alert>
                  <AlertTitle>Have I Been Pwned could not be loaded</AlertTitle>
                  <AlertDescription>
                    This list of publicly available leaks needs the Have I Been Pwned catalogue.
                  </AlertDescription>
                </Alert>
              ) : null}
              {hibpBiggest.length ? (
                hibpBiggest.map((item) => <NewsItem key={`hibp-${item.url}`} item={item} featured />)
              ) : payload.hibpLive !== false ? (
                <p className="text-sm text-muted-foreground">
                  Have I Been Pwned did not list any breaches added or dated in {year}.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card className="animate-rise shadow-sm">
            <CardHeader>
              <NewspaperIcon className="mb-2 size-5 text-primary" />
              <CardTitle>Biggest news leak headlines of {year}</CardTitle>
              <CardDescription>
                {payload.newsBiggestNote ||
                  `Ranked from news headlines saved in ${year}. These are not Have I Been Pwned catalogue entries.`}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              {newsBiggest.length ? (
                newsBiggest.map((item) => <NewsItem key={`news-biggest-${item.url}`} item={item} />)
              ) : (
                <p className="text-sm text-muted-foreground">
                  StablePass does not yet have enough saved {year} news headlines to rank this list.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_13.5rem]">
        <Card className="animate-rise shadow-sm">
          <CardHeader>
            <NewspaperIcon className="mb-2 size-5 text-primary" />
            <CardTitle>Latest headlines</CardTitle>
            <CardDescription>
              {payload
                ? `${headlines.length} item${headlines.length === 1 ? "" : "s"} from the current feeds.`
                : "Loading the public RSS feeds."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {!payload && !error ? (
              <p className="text-sm text-muted-foreground">Loading headlines…</p>
            ) : null}

            {payload && !headlines.length ? (
              <p className="text-sm text-muted-foreground">No headlines are available from the feeds right now.</p>
            ) : null}

            {headlines.map((item) => (
              <NewsItem key={item.url} item={item} />
            ))}
          </CardContent>
        </Card>

        {payload?.sources?.length ? (
          <Card className="animate-rise h-fit shadow-sm lg:sticky lg:top-[var(--app-sticky-top)]">
            <CardHeader>
              <CardTitle className="text-base">Sources</CardTitle>
              <CardDescription>Public feeds and catalogues used on this page.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {payload.sources.map((source) => (
                <a
                  key={source.id}
                  className="underline-offset-4 hover:underline"
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {source.name}
                </a>
              ))}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  )
}

function formatAccountCount(value?: number) {
  if (value === undefined || value === null) {
    return ""
  }
  return `${value.toLocaleString("en-GB")} accounts`
}

function NewsItem({ item, featured = false }: { item: NewsHeadline; featured?: boolean }) {
  const isHibp = item.kind === "hibp" || item.source === "Have I Been Pwned"
  const dateLabel = isHibp
    ? item.breachDate
      ? `Breach date ${formatNewsDate(item.breachDate)}`
      : formatNewsDate(item.publishedAt)
    : formatNewsDate(item.publishedAt)

  return (
    <article className="grid gap-2 rounded-xl border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{item.source}</Badge>
        <span className="text-sm text-muted-foreground">{dateLabel}</span>
        {featured && item.addedDate ? (
          <span className="text-sm text-muted-foreground">Added {formatNewsDate(item.addedDate)}</span>
        ) : null}
      </div>
      <h2 className="text-lg font-medium tracking-tight">
        <a className="underline-offset-4 hover:underline" href={item.url} target="_blank" rel="noreferrer">
          {item.title}
        </a>
      </h2>
      {item.pwnCount ? (
        <p className="text-sm text-muted-foreground">{formatAccountCount(item.pwnCount)}</p>
      ) : null}
      <a
        className="inline-flex w-fit items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
        href={item.url}
        target="_blank"
        rel="noreferrer"
      >
        {isHibp ? "View on Have I Been Pwned" : `Read on ${item.source}`}
        <ExternalLinkIcon className="size-3.5" />
      </a>
    </article>
  )
}
