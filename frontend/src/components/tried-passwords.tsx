import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export type TriedPassword = {
  attempt: number
  password: string
  status: "checking" | "failed" | "accepted" | "stopped"
  detail?: string
}

type TriedPasswordsProps = {
  attempts: TriedPassword[]
  limit: number
  visible?: boolean
  embedded?: boolean
}

export function TriedPasswords({ attempts, limit, visible = attempts.length > 0, embedded = false }: TriedPasswordsProps) {
  if (!visible) {
    return null
  }

  const description = attempts.length
    ? `${attempts.length} of ${limit} checked in this run. Failed passwords were found online and discarded.`
    : "Each candidate appears here as it is checked, so you can scan the history without reading the full status feed."

  const list = attempts.length ? (
    <div className="max-h-64 overflow-y-auto pr-1">
      <ul className="grid gap-2">
        {attempts.map((attempt) => (
          <li key={attempt.attempt} className="rounded-xl border bg-muted/40 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs tabular-nums text-muted-foreground">#{attempt.attempt}</span>
              <Badge variant={badgeVariant(attempt.status)}>{statusLabel(attempt.status)}</Badge>
              <span className="font-mono text-sm break-all">{attempt.password}</span>
            </div>
            {attempt.detail ? <p className="mt-1 text-xs text-muted-foreground">{attempt.detail}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  ) : (
    <p className="text-sm text-muted-foreground">Waiting for the first candidate.</p>
  )

  if (embedded) {
    return (
      <div className="grid gap-2">
        <div>
          <p className="text-sm font-medium">Tried passwords</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        {list}
      </div>
    )
  }

  return (
    <Card className="animate-rise shadow-sm">
      <CardHeader>
        <CardTitle>Tried passwords</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{list}</CardContent>
    </Card>
  )
}

function statusLabel(status: TriedPassword["status"]) {
  if (status === "checking") return "Checking"
  if (status === "accepted") return "Accepted"
  if (status === "stopped") return "Stopped"
  return "Failed"
}

function badgeVariant(status: TriedPassword["status"]) {
  if (status === "accepted") return "default" as const
  if (status === "checking" || status === "stopped") return "secondary" as const
  return "destructive" as const
}

export function markTriedPasswordsStopped(attempts: TriedPassword[]) {
  return attempts.map((attempt) =>
    attempt.status === "checking"
      ? { ...attempt, status: "stopped" as const, detail: "Lookup stopped." }
      : attempt
  )
}
