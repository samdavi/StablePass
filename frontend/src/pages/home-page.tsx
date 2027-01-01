import { Link } from "react-router-dom"
import {
  BookOpenIcon,
  ClipboardCheckIcon,
  Gamepad2Icon,
  InfoIcon,
  NewspaperIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react"

import { GitHubLogo } from "@/components/brand-icons"
import { LeakStats } from "@/components/leak-stats"
import { QuizCallToAction } from "@/components/quiz-cta"
import { ToolFeatures, ToolOverview } from "@/components/tool-explainer"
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
    to: "/compliance",
    title: "Compliance",
    text: "Compare password rules across NIST, OWASP, CISA, NCSC, PCI DSS, ISO 27001, SOC 2, HIPAA, CIS, and more.",
    icon: ClipboardCheckIcon,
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
    title: "About & Contact",
    text: "Learn how StablePass works, the research behind it, and how to send feedback or report a problem.",
    icon: InfoIcon,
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

      <QuizCallToAction />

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
