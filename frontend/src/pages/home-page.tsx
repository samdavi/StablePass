import { Link } from "react-router-dom"
import {
  ArrowRightIcon,
  AwardIcon,
  BookOpenIcon,
  Gamepad2Icon,
  InfoIcon,
  MailIcon,
  NewspaperIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react"

import { GitHubLogo } from "@/components/brand-icons"
import { LeakStats } from "@/components/leak-stats"
import { ToolFeatures, ToolOverview } from "@/components/tool-explainer"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const pages = [
  {
    to: "/generate",
    title: "Generate",
    text: "Create a password that makes it hard for attackers, then hash and check it before it is shown.",
    icon: SparklesIcon,
  },
  {
    to: "/check",
    title: "Check",
    text: "See whether a password you already use would be useful to an attacker.",
    icon: SearchIcon,
  },
  {
    to: "/analyse",
    title: "Analyse",
    text: "Understand a password and whether it is safe from attackers.",
    icon: ShieldCheckIcon,
  },
  {
    to: "/understand",
    title: "Understand",
    text: "Read how hashing, leaks, and common attacks work, and why a familiar password is easy to reverse.",
    icon: BookOpenIcon,
  },
  {
    to: "/quiz",
    title: "Quiz",
    text: "Play Crack the Vault — an interactive beginner-to-intermediate password hacking quiz with a downloadable PDF certificate.",
    icon: Gamepad2Icon,
  },
  {
    to: "/news",
    title: "News",
    text: "See this year’s leak figures, then browse live breach and password-leak headlines from public RSS feeds.",
    icon: NewspaperIcon,
  },
  {
    to: "/about",
    title: "About",
    text: "A tool used to keep your passwords safe, and to stop you making unsafe ones.",
    icon: InfoIcon,
  },
  {
    to: "/contact",
    title: "Contact",
    text: "Send feedback, report a problem, or ask a question about the tool.",
    icon: MailIcon,
  },
]

export function HomePage() {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-10">
      <section className="animate-rise grid gap-5">
        <p className="text-sm font-medium text-primary">StablePass</p>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
          A tool used to keep your passwords safe.
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">
          StablePass generates random passwords, hashes them, and checks public leak and rainbow-table sources. A
          password is shown only after those lookups cannot reverse it.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="lg" className="h-11 px-5 text-base">
            <Link to="/generate">
              <SparklesIcon />
              Generate a password
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-11 px-5 text-base">
            <Link to="/check">
              <SearchIcon />
              Check a password
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-11 px-5 text-base">
            <Link to="/understand">
              <BookOpenIcon />
              Understand how it works
            </Link>
          </Button>
        </div>
      </section>

      <Card className="animate-rise relative overflow-hidden border-primary/35 bg-gradient-to-br from-primary/10 via-card to-amber-500/10 shadow-sm">
        <CardContent className="grid gap-5 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="grid gap-2.5">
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

      <LeakStats compact />

      <ToolOverview />

      <ToolFeatures />

      <section className="animate-rise grid gap-4">
        <div className="grid gap-2">
          <h2 className="text-2xl font-semibold tracking-tight">Open a page</h2>
          <p className="max-w-2xl text-muted-foreground">
            Each tool is its own page. Use the buttons below, or the navigation at the top of the site.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {pages.map((page) => (
            <Card key={page.to} className="shadow-sm">
              <CardHeader>
                <page.icon className="mb-2 size-5 text-primary" />
                <CardTitle>{page.title}</CardTitle>
                <CardDescription>{page.text}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild className="w-full sm:w-auto">
                  <Link to={page.to}>Open {page.title}</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <CardTitle>Learn how passwords are attacked</CardTitle>
          <CardDescription>
            Understand explains hashing, storage, rainbow tables, common attacks, lookup sources, and published guidance.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/understand">
              <BookOpenIcon />
              Open Understand
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/about">About StablePass</Link>
          </Button>
          <Button asChild variant="outline">
            <a href="https://github.com/samdavi/StablePass" target="_blank" rel="noreferrer">
              <GitHubLogo className="size-4" />
              View the source on GitHub
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
