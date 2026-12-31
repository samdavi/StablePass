import {
  EyeOffIcon,
  GlobeIcon,
  HashIcon,
  SearchIcon,
  SmileIcon,
  ThumbsUpIcon,
} from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const features = [
  {
    icon: GlobeIcon,
    title: "Works everywhere",
    text: "Built as a web app so it is available on a range of platforms that have a compatible web browser, including phones, tablets, and computers.",
  },
  {
    icon: EyeOffIcon,
    title: "Anonymous",
    text: "We do not collect any personal or identifiable information from you. There is no logging or processing of your data, and passwords are not stored.",
  },
  {
    icon: HashIcon,
    title: "Hash comparison",
    text: "Before a password is generated, it is hashed and compared with databases of leaked hashes to make sure the password is secure.",
  },
  {
    icon: SmileIcon,
    title: "Free to use",
    text: "There is no fee or subscription for this service. It was created to better the community.",
  },
  {
    icon: SearchIcon,
    title: "Built-in hash lookup",
    text: "StablePass searches public hash and lookup sources itself. Each candidate is checked across those sites, with a live pass, fail, or skip result for every check.",
  },
  {
    icon: ThumbsUpIcon,
    title: "Easy to use",
    text: "Create simple and advanced passwords in seconds using your own pre-determined preferences.",
  },
]

export function ToolOverview() {
  return (
    <Card className="animate-rise shadow-sm">
      <CardHeader>
        <CardTitle>
          <h2 className="text-xl font-semibold">What is this tool?</h2>
        </CardTitle>
        <CardDescription>A generator that refuses a password if typical cracking methods can already reverse it.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm text-muted-foreground">
        <p>
          StablePass lets you generate passwords from 8 to 128 characters, with lowercase, uppercase, symbols, and
          numbers. Each candidate is hashed and checked against public lookup sites. If the password is found, it is
          discarded and a new one is generated. Once a password cannot be found online, it is shown to you.
        </p>
        <p>
          Check tests a password you already use. Analyse explains strength, hashes, and published guidance. Understand
          covers hashing, leaks, and the attacks those checks are meant to stop.
        </p>
      </CardContent>
    </Card>
  )
}

export function ToolFeatures() {
  return (
    <section className="animate-rise grid gap-4">
      <div className="grid gap-2">
        <h2 className="text-2xl font-semibold tracking-tight">Features</h2>
        <p className="max-w-2xl text-muted-foreground">At a glance.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {features.map((feature) => (
          <Card key={feature.title} className="shadow-sm">
            <CardHeader>
              <feature.icon className="mb-2 size-5 text-primary" />
              <CardTitle>{feature.title}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">{feature.text}</CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}

export function RealLifeExample() {
  return (
    <Card className="animate-rise min-w-0 shadow-sm">
      <CardHeader>
        <CardTitle>Real life example</CardTitle>
        <CardDescription>
          Two passwords can look similar from the outside and still be very different after a leak.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid min-w-0 grid-cols-1 gap-4 text-sm text-muted-foreground">
        <p>
          Let’s say we have two passwords: <span className="font-mono text-foreground">aaron431</span>, which has been
          created by someone, and <span className="font-mono text-foreground">8ddpdng9</span>, which has been created by
          this generator. From the outside you may think that both passwords are safe, although aaron431 is actually
          extremely worse. Let’s see why.
        </p>
        <ol className="grid min-w-0 grid-cols-1 list-decimal gap-3 pl-5">
          <li className="min-w-0">
            <span className="font-medium text-foreground">We hash both values using SHA-256.</span>
            <br />
            <code className="break-all font-mono text-xs">
              aaron431 = 37a199c360ae9f91285e88bdded7f041025a0954f5984891d280e2419b176dd4
            </code>
            <br />
            <code className="break-all font-mono text-xs">
              8ddpdng9 = ea47ff2b39a8880d902d1f7cbb672f321a081cd402646080e48c3e604d236396
            </code>
          </li>
          <li>
            <span className="font-medium text-foreground">
              An attacker compromises a database using one of many methods and is able to obtain our hash value.
            </span>
            <br />
            Phishing, SQL injection, brute force, insider threat, malware.
          </li>
          <li>
            <span className="font-medium text-foreground">The attacker attempts to find the password from the hashes.</span>
            <br />
            An attacker grabs a list of{" "}
            <a
              className="text-foreground underline-offset-4 hover:underline"
              href="https://www.csoonline.com/article/3526408/most-common-passwords.html"
              target="_blank"
              rel="noreferrer"
            >
              the most common passwords from 2018–2020
            </a>{" "}
            and creates hashes for each password on the list, then compares those hashes against each hashed password
            from the database.
          </li>
          <li>
            <span className="font-medium text-foreground">The attacker is able to get one of the passwords.</span>
            <br />
            As aaron431 is a commonly used password and the attacker has created a hash value for it, they were able to
            find the text value for the hash and therefore determine the password was aaron431. As 8ddpdng9 was randomly
            generated, is not a popular password, and does not contain dictionary words, it is almost impossible that
            the attacker will reverse this hash from a common-password list. Even if the attacker looks on the internet,
            they are very unlikely to find the plaintext, because this generator has already searched public lookup
            sources for that password and was unable to find it.
          </li>
        </ol>
      </CardContent>
    </Card>
  )
}

export function HashingVideo() {
  return (
    <section className="animate-rise grid gap-3">
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <iframe
          className="aspect-video w-full"
          src="https://www.youtube-nocookie.com/embed/RtUvMJFP_IE?modestbranding=1&showinfo=0&color=white"
          title="How password hashing works"
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
      <p className="text-center text-sm text-muted-foreground">
        Video credit of{" "}
        <a
          className="underline-offset-4 hover:underline"
          href="https://www.youtube.com/channel/UCzWQYUVCpZqtN93H8RR44Qw"
          target="_blank"
          rel="noreferrer"
        >
          Seeker
        </a>
      </p>
    </section>
  )
}
