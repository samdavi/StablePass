import { useEffect } from "react"
import { BookOpenIcon, DatabaseIcon, MailIcon, ShuffleIcon, SparklesIcon, UsersIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { GitHubLogo } from "@/components/brand-icons"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const values = [
  {
    icon: SparklesIcon,
    title: "Complex passwords",
    text: "Use uppercase, lowercase, numbers, and symbols so the password is hard to guess.",
  },
  {
    icon: ShuffleIcon,
    title: "Random passwords",
    text: "Generated passwords are not dictionary words or familiar patterns.",
  },
  {
    icon: DatabaseIcon,
    title: "Leak protection",
    text: "A password is only shown after public lookup sources cannot reverse its hash.",
  },
]

const surveyStats = [
  {
    stat: "89.2%",
    label: "Reused passwords across multiple services",
    impact: "Reinforced the need for fast, unique generation for every account.",
  },
  {
    stat: "86.5%",
    label: "Had never checked if credentials were leaked",
    impact: "Directly motivated building the Check page alongside Generate.",
  },
  {
    stat: "51.4%",
    label: "Had never used a password manager or generator",
    impact: "Led to password-manager guidance and Save/Print options for adoption.",
  },
  {
    stat: "41.7%",
    label: "Had experienced an unauthorised account login",
    impact: "Showed how real credential takeover is for everyday internet users.",
  },
]

const generatorGaps = [
  "None verified generated password hashes against public rainbow-table or breach sources before showing them.",
  "None exposed the cryptographic hash breakdown so users could see or inspect what gets checked.",
  "None let users set minimum character counts per type (needed for strict policies such as NHS-style rules).",
  "Several showed misleading strength meters — for example, marking 11 lowercase characters (26¹¹ combinations) as strong compared to 102¹¹ with all four character sets.",
]

export function AboutPage() {
  useEffect(() => {
    if (window.location.hash === "#contact") {
      const target = document.getElementById("contact")
      if (target) {
        const headerHeight = document.querySelector("header")?.getBoundingClientRect().height ?? 108
        const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerHeight - 20)
        window.scrollTo({ top, behavior: "smooth" })
      }
    }
  }, [])

  return (
    <div className="grid min-w-0 grid-cols-1 gap-8">
      <section className="animate-rise grid max-w-3xl gap-3">
        <p className="text-sm font-medium text-primary">About &amp; Contact</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
          A tool used to keep your passwords safe.
        </h1>
        <p className="text-muted-foreground">
          StablePass is a tool that does not let you make unsafe passwords. It was originally made as part of a
          dissertation project, and creates passwords that are complex, random, and not already sitting in public leak
          or rainbow-table lookups, so typical attacker methods are less likely to recover them.
        </p>
      </section>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <CardTitle>What StablePass is for</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm text-muted-foreground">
          <p>
            This password generator was created to benefit society by making secure passwords easier to get. A password
            that looks complicated can still be unsafe if it is short, reused, or already known from a leak. StablePass
            tries to stop that before the password is used.
          </p>
          <p>
            Generate creates a candidate, hashes it, and checks public sources. If the password is found, it is discarded
            and another is generated. Check lets you test a password you already use. Analyse explains strength, hashes,
            and published guidance. Understand covers hashing, leaks, and common attacks.
          </p>
          <p>
            The tool does not collect personal information and does not store the passwords you generate or check. It is
            free to use, and the source is public so you can inspect how the lookups work.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild>
              <Link to="/generate">Generate a password</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/">Read the landing page</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        {values.map((value) => (
          <Card key={value.title} className="animate-rise shadow-sm">
            <CardHeader>
              <value.icon className="mb-2 size-5 text-primary" />
              <CardTitle>{value.title}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">{value.text}</CardContent>
          </Card>
        ))}
      </div>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <UsersIcon className="mb-2 size-5 text-primary" />
          <CardTitle>Research behind StablePass</CardTitle>
          <CardDescription>
            Primary user research (n = 37 everyday internet users) conducted during the original dissertation study
            directly shaped StablePass’s features.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {surveyStats.map((item) => (
              <div key={item.label} className="rounded-xl border bg-muted/30 p-4">
                <p className="text-2xl font-semibold tracking-tight text-primary">{item.stat}</p>
                <p className="mt-1 text-sm font-medium text-foreground">{item.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.impact}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <BookOpenIcon className="mb-2 size-5 text-primary" />
          <CardTitle>Why build another password generator?</CardTitle>
          <CardDescription>
            Benchmarking five popular generators (1Password, LastPass, Norton, NordPass, and PasswordGenerator.net)
            highlighted four gaps StablePass was designed to close — and how the project has evolved since v1.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm text-muted-foreground">
          <ul className="grid list-disc gap-2 pl-5">
            {generatorGaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
          <p>
            In the original dissertation, checking passwords against leaked breach databases (beyond rainbow tables) was
            listed as the top item for future work. The modern rewrite completes that vision — replacing the original
            Bootstrap, jQuery, and Search-That-Hash prototype with a React interface, direct multi-source hash lookups,
            and Have I Been Pwned k-anonymity breach checks.
          </p>
        </CardContent>
      </Card>

      <Card id="contact" className="animate-rise scroll-mt-36 border-primary/25 bg-primary/[0.03] shadow-sm">
        <CardHeader>
          <MailIcon className="mb-2 size-5 text-primary" />
          <CardTitle>Contact &amp; Feedback</CardTitle>
          <CardDescription>
            Have a bug report, feature idea, or question about StablePass? Reach out directly or open an issue on GitHub.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild>
            <a href="https://samdavi.com/contact" target="_blank" rel="noreferrer">
              <MailIcon />
              Send an email (samdavi.com)
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href="https://github.com/samdavi/StablePass/issues" target="_blank" rel="noreferrer">
              <GitHubLogo />
              Report an issue on GitHub
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
