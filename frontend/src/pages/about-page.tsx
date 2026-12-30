import { DatabaseIcon, ShuffleIcon, SparklesIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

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

export function AboutPage() {
  return (
    <div className="grid gap-8">
      <section className="animate-rise grid max-w-3xl gap-3">
        <p className="text-sm font-medium text-primary">About</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
          A tool used to keep your passwords safe.
        </h1>
        <p className="text-muted-foreground">
          StablePass is a tool that does not let you make unsafe passwords. It started as a final-year project at
          Bournemouth University by{" "}
          <a className="underline-offset-4 hover:underline" href="https://www.samdavi.com/" target="_blank" rel="noreferrer">
            Sam D
          </a>
          . It creates passwords that are complex, random, and not already sitting in public leak or rainbow-table
          lookups, so typical attacker methods are less likely to recover them.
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
    </div>
  )
}
