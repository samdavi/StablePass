import { Link } from "react-router-dom"
import { ArrowRightIcon, AwardIcon, Gamepad2Icon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

export function QuizCallToAction() {
  return (
    <Card className="animate-rise relative overflow-hidden border-primary/35 bg-gradient-to-br from-primary/10 via-card to-amber-500/10 shadow-sm">
      <CardContent className="grid gap-5 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
        <div className="grid min-w-0 grid-cols-1 gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="gap-1.5">
              <Gamepad2Icon className="size-3.5" />
              Interactive Quiz
            </Badge>
            <Badge variant="outline" className="gap-1 border-amber-500/40 text-amber-700 dark:text-amber-300">
              <AwardIcon className="size-3" />
              Earn a PDF Certificate
            </Badge>
          </div>
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            Learn how password hacking works by playing “Crack the Vault”
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            A fun, beginner-friendly interactive journey: see how login hashing works, run a SQL injection breach,
            crack a stolen hash with a rainbow table, stop password reuse, spot 12 hacker traps, and defeat the final
            boss.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild size="lg">
              <Link to="/quiz">
                <Gamepad2Icon />
                Play the Quiz
                <ArrowRightIcon />
              </Link>
            </Button>
          </div>
        </div>
        <div className="hidden items-center justify-center sm:flex">
          <div className="grid gap-1.5 rounded-2xl border bg-background/80 p-4 text-xs font-medium text-muted-foreground shadow-xs backdrop-blur">
            <p className="font-semibold text-foreground">7 Interactive Stages</p>
            <p>✓ Real Sign-Up &amp; Hash Demo</p>
            <p>✓ SQLi &amp; Rainbow Table Crack</p>
            <p>✓ Downloadable Certificate</p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
