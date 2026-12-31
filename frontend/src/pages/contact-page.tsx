import { MailIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

export function ContactPage() {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-6">
      <section className="animate-rise grid gap-3">
        <p className="text-sm font-medium text-primary">Contact</p>
        <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
          Send feedback or report a problem.
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Use the contact page for bugs, ideas, or general questions about StablePass.
        </p>
      </section>
      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <CardTitle>Email</CardTitle>
          <CardDescription>This opens the contact form on samdavi.com.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <a href="https://samdavi.com/contact" target="_blank" rel="noreferrer">
              <MailIcon />
              Send an email
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
