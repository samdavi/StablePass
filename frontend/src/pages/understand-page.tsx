import { type ReactNode } from "react"
import { Link } from "react-router-dom"
import {
  ArrowRightIcon,
  BookOpenIcon,
  DatabaseIcon,
  FingerprintIcon,
  Gamepad2Icon,
  KeyRoundIcon,
  LockIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TableIcon,
  UsersIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { HashingVideo, RealLifeExample } from "@/components/tool-explainer"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const lookupSites = [
  { name: "Have I Been Pwned", does: "Checks whether a password appears in known breaches, using a partial SHA-1 or NTLM hash so the full password is not sent." },
  { name: "Weakpass", does: "Searches public dumps for MD5, SHA-1, SHA-256, SHA-512, and NTLM hashes." },
  { name: "Gromweb", does: "Looks up MD5 and SHA-1 hashes against a large reverse index." },
  { name: "HashDecryption", does: "A public reverse-hash site that returns the original text when an MD5, SHA-256, or MD4 hash is already known." },
  { name: "CrackCrypt", does: "Looks up MD5, SHA-1, SHA-256, SHA-512, and NTLM hashes and returns the original text when the hash is already known." },
  { name: "NTLM.PW", does: "Looks up MD5, SHA-256, and NTLM hashes and returns the original text when the hash is already known." },
]

export function UnderstandPage() {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-8">
      <section className="animate-rise grid max-w-3xl gap-3">
        <p className="text-sm font-medium text-primary">Understand passwords</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">A short guide to how passwords really work.</h1>
        <p className="text-muted-foreground">
          This page is for anyone who uses passwords and wants the security details without a long essay. It covers
          hashing, storage, common attacks, and the lookup sources StablePass uses.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/generate">
              <SparklesIcon />
              Generate
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/check">
              <SearchIcon />
              Check
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/analyse">
              <ShieldCheckIcon />
              Analyse
            </Link>
          </Button>
        </div>
      </section>

      <Card className="animate-rise relative overflow-hidden border-primary/35 bg-gradient-to-br from-primary/10 via-card to-emerald-500/10 shadow-sm">
        <CardContent className="grid gap-5 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="grid gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="gap-1.5">
                <Gamepad2Icon className="size-3.5" />
                Interactive Quiz
              </Badge>
              <Badge variant="outline">7 stages · Beginner friendly</Badge>
            </div>
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              Learn how password hacking works by playing “Crack the Vault”
            </h2>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Try a live login hashing demo, drag &amp; drop the storage pipeline, simulate a SQL injection hash breach,
              crack a stolen hash, stop password reuse, and defeat Hoodie the Hacker to earn your PDF certificate.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button asChild size="lg" className="h-auto min-h-10 max-w-full whitespace-normal py-2 text-center">
                <Link to="/quiz">
                  <Gamepad2Icon className="shrink-0" />
                  Play Crack the Vault &amp; Earn Certificate
                  <ArrowRightIcon className="shrink-0" />
                </Link>
              </Button>
            </div>
          </div>
          <div className="hidden items-center justify-center sm:flex">
            <div className="flex items-center gap-3 rounded-2xl border bg-background/80 p-4 shadow-xs backdrop-blur">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                <LockIcon className="size-7" />
              </div>
              <div className="text-xs font-medium text-muted-foreground">
                <p className="font-semibold text-foreground">Drag &amp; Drop</p>
                <p>Live Hash Cracking</p>
                <p>Confetti Finale</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <LockIcon className="mb-2 size-5 text-primary" />
          <CardTitle>Why passwords matter</CardTitle>
          <CardDescription>A password is often the only lock on email, banking, shopping, and work accounts.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm text-muted-foreground">
          <p>
            If someone learns your password, they can read mail, reset other accounts, spend money, or pretend to be you. A strong password is not about looking clever. It is about being long, unique, and not already known from an earlier leak.
          </p>
          <p>
            Short or familiar passwords fail first because attackers do not guess at random. They start with the passwords people actually use.
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="animate-rise shadow-sm">
          <CardHeader>
            <DatabaseIcon className="mb-2 size-5 text-primary" />
            <CardTitle>How a password is stored</CardTitle>
            <CardDescription>A careful site never keeps the password itself.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <FlowDiagram
              steps={[
                { title: "You choose a password", detail: "The site receives it once, over HTTPS." },
                { title: "A unique salt is added", detail: "The salt is different for every account." },
                { title: "A slow hash is computed", detail: "Argon2id, scrypt, or PBKDF2. Not MD5." },
                { title: "Only the hash is stored", detail: "The original password is discarded." },
              ]}
            />
            <p className="text-sm text-muted-foreground">
              A hash is a one-way fingerprint. The same password always produces the same hash, but the hash should not be reversible. A salt makes two people with the same password get different stored values. A pepper is an extra secret kept away from the database.
            </p>
          </CardContent>
        </Card>

        <Card className="animate-rise shadow-sm">
          <CardHeader>
            <KeyRoundIcon className="mb-2 size-5 text-primary" />
            <CardTitle>What happens when you log in</CardTitle>
            <CardDescription>The site repeats the same recipe and compares fingerprints.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <FlowDiagram
              steps={[
                { title: "You type the password", detail: "It travels to the site, preferably over HTTPS." },
                { title: "The stored salt is loaded", detail: "The site does not look up your original password." },
                { title: "The same slow hash runs", detail: "Password + salt, then Argon2id or similar." },
                { title: "The hashes are compared", detail: "A match means you typed the right password." },
              ]}
            />
            <p className="text-sm text-muted-foreground">
              If the database is stolen, attackers get hashes, not a neat list of passwords. Whether those hashes can be turned back into passwords depends on how they were stored and how strong the passwords were.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <FingerprintIcon className="mb-2 size-5 text-primary" />
          <CardTitle>Why hashes and rainbow tables are dangerous</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <RainbowDiagram />
          <div className="grid gap-3 text-sm text-muted-foreground">
            <p>
              Fast hashes such as MD5, SHA-1, and unsalted SHA-256 were built for speed. That is useful for files and dangerous for passwords, because a stolen hash can be tested billions of times per second.
            </p>
            <p>
              A rainbow table is a precomputed lookup: hash in, password out. If a site stored a fast hash with no salt, an attacker can reverse many passwords almost instantly. That is why StablePass hashes a candidate and asks public lookup sites whether that hash is already known.
            </p>
          </div>
        </CardContent>
      </Card>

      <RealLifeExample />

      <HashingVideo />

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <ShieldAlertIcon className="mb-2 size-5 text-primary" />
          <CardTitle>Common password and hash attacks</CardTitle>
          <CardDescription>Most account takeovers use one of these, often after a leak. Dictionary attacks and rainbow tables are different methods.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <AttackBlock
            title="Dictionary attack"
            text="The attacker tries a list of likely passwords and words, hashes each guess, and compares those hashes with the stolen hash. If the password was on the list, the match reveals it."
          >
            <DictionaryDiagram />
          </AttackBlock>
          <AttackBlock
            title="Rainbow table"
            text="The attacker looks up a stolen hash in a precomputed table of hashes and reads off the matching password. This is a lookup, not a fresh guess of every word."
          >
            <RainbowDiagram />
          </AttackBlock>
          <AttackBlock
            title="Credential stuffing"
            text="Stolen username and password pairs from one site are tried on other sites. This works when people reuse the same password."
          >
            <StuffingDiagram />
          </AttackBlock>
          <AttackBlock
            title="Brute force"
            text="The attacker tries many combinations, often every string of a given length. Each extra character multiplies the work, which is why length matters."
          >
            <BruteForceDiagram />
          </AttackBlock>
          <AttackBlock
            title="Phishing"
            text="The attacker steals a password from you, often with a fake login page. You are more protected if you do not reuse passwords, because one stolen password then opens fewer accounts."
          >
            <PhishingDiagram />
          </AttackBlock>
          <AttackBlock
            title="Password reuse"
            text="One leaked password opens every site where you used it. Unique passwords stop that chain, even if one site is breached or phished."
          >
            <ReuseDiagram />
          </AttackBlock>
        </CardContent>
      </Card>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <UsersIcon className="mb-2 size-5 text-primary" />
          <CardTitle>How a weak password leaves you vulnerable</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <WeakPasswordDiagram />
          <ul className="grid list-disc gap-2 pl-5 text-sm text-muted-foreground">
            <li>
              Research shows roughly <strong>90.5%</strong> of human-chosen passwords fall into predictable personal
              categories (47.5% family or pets, 32% favourite teams or hobbies, 11% fantasy words), leaving only{" "}
              <strong>9.5%</strong> truly cryptic (Yampolskiy, 2006).
            </li>
            <li>It is likely already in a wordlist, so a dictionary attack can recover it after a leak.</li>
            <li>If the stored hash is unsalted and fast, a rainbow table can reverse it by lookup.</li>
            <li>If you reused it, one breach becomes many account takeovers.</li>
            <li>
              Guessable pieces and small character sets shrink the search dramatically — 11 lowercase letters have
              26¹¹ combinations, whereas 11 mixed uppercase, lowercase, numbers, and symbols expand to 102¹¹.
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <TableIcon className="mb-2 size-5 text-primary" />
          <CardTitle>What rainbow-table and lookup sites do</CardTitle>
          <CardDescription>These services do not “hack” a live account. They answer whether a hash or password is already in a public collection.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          {lookupSites.map((site) => (
            <div key={site.name} className="rounded-xl border p-3">
              <p className="text-sm font-medium">{site.name}</p>
              <p className="text-sm text-muted-foreground">{site.does}</p>
            </div>
          ))}
          <p className="text-sm text-muted-foreground">
            Generate and Check can search these {lookupSites.length} public sources and 14 hash types. Common website hashes are MD5, SHA-1,
            SHA-256, SHA-512, and NTLM. You can also include MD4, SHA-224, SHA-384, SHA3-224, SHA3-256, SHA3-384,
            SHA3-512, BLAKE2s, and BLAKE2b. Analyse stays local and does not search them. If a lookup finds your
            password, treat it as public and replace it. If every selected source is unavailable, StablePass reports a
            lookup failure instead of calling the password safe.
          </p>
        </CardContent>
      </Card>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <BookOpenIcon className="mb-2 size-5 text-primary" />
          <CardTitle>What NIST, OWASP, CISA, and NCSC recommend</CardTitle>
          <CardDescription>These groups publish the guidance StablePass uses on Generate and Analyse.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <GuideRow
            name="NIST"
            text="Prefer length over composition tricks. At least 15 characters when the password is used on its own, at least 8 with multi-factor authentication, and block common or compromised passwords. Forced complexity rules are not required."
          />
          <GuideRow
            name="OWASP"
            text="Use long passwords, allow paste from a password manager, and store passwords with a slow hash such as Argon2id. Fast hashes are not suitable for password storage."
          />
          <GuideRow
            name="CISA"
            text="Use a long random password or a passphrase of unrelated words, keep it unique, and turn on multi-factor authentication."
          />
          <GuideRow
            name="NCSC"
            text="Three random words can beat a short complicated password. Length and uniqueness matter more than swapping letters for symbols."
          />
          <p className="text-sm text-muted-foreground">
            The reason is practical: attackers automate guessing. Length, uniqueness, breach checks, and slow storage hashes raise the cost. Symbol substitutions such as P@ssw0rd do not, because those patterns are already in the wordlists.
          </p>
        </CardContent>
      </Card>

      <Card className="animate-rise shadow-sm">
        <CardHeader>
          <ShieldCheckIcon className="mb-2 size-5 text-primary" />
          <CardTitle>Other short habits that help</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm text-muted-foreground">
          <p>Use a password manager so every account can have a long unique password.</p>
          <p>Turn on multi-factor authentication. A stolen password is then not enough on its own.</p>
          <p>Do not send passwords by email or chat. If a site asks you to reuse an old password, refuse.</p>
          <p>
            After you create or receive a password,{" "}
            <Link className="text-foreground underline-offset-4 hover:underline" to="/analyse">
              Analyse
            </Link>{" "}
            it for strength and storage examples, then{" "}
            <Link className="text-foreground underline-offset-4 hover:underline" to="/check">
              Check
            </Link>{" "}
            whether it is already known online.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function FlowDiagram({ steps }: { steps: { title: string; detail: string }[] }) {
  return (
    <ol className="grid gap-2">
      {steps.map((step, index) => (
        <li key={step.title} className="grid grid-cols-[auto_1fr] gap-3">
          <div className="flex flex-col items-center">
            <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {index + 1}
            </span>
            {index < steps.length - 1 ? <span className="mt-1 w-px flex-1 bg-border" /> : null}
          </div>
          <div className="rounded-xl border bg-muted/40 px-3 py-2">
            <p className="text-sm font-medium">{step.title}</p>
            <p className="text-sm text-muted-foreground">{step.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

function AttackBlock({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="grid gap-3 rounded-2xl border p-4">
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
      {children}
    </div>
  )
}

function MiniFlow({ boxes }: { boxes: { title: string; detail: string }[] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      {boxes.map((box, index) => (
        <div key={box.title} className="rounded-xl bg-muted/40 p-3">
          <p className="text-xs tracking-wide text-muted-foreground uppercase">Step {index + 1}</p>
          <p className="mt-1 text-sm font-medium">{box.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{box.detail}</p>
        </div>
      ))}
    </div>
  )
}

function DictionaryDiagram() {
  return (
    <MiniFlow
      boxes={[
        { title: "Likely passwords", detail: "Words, names, and leaked passwords." },
        { title: "Hash each guess", detail: "The attacker computes the same hash the site stored." },
        { title: "Compare with the leak", detail: "A match turns the stolen hash back into the password." },
      ]}
    />
  )
}

function RainbowDiagram() {
  return (
    <div className="overflow-hidden rounded-2xl border bg-muted/30 p-3 sm:p-4">
      <svg viewBox="0 0 640 150" className="h-auto w-full" role="img" aria-label="Rainbow table lookup diagram">
        <rect x="12" y="40" width="150" height="70" rx="12" className="fill-card stroke-border" strokeWidth="2" />
        <text x="87" y="70" textAnchor="middle" className="fill-foreground text-[13px] font-medium">Stolen hash</text>
        <text x="87" y="90" textAnchor="middle" className="fill-muted-foreground text-[11px]">5f4dcc3b...</text>
        <path d="M170 75 H230" className="stroke-primary" strokeWidth="2" />
        <rect x="238" y="28" width="170" height="94" rx="12" className="fill-card stroke-border" strokeWidth="2" />
        <text x="323" y="58" textAnchor="middle" className="fill-foreground text-[13px] font-medium">Rainbow table</text>
        <text x="323" y="80" textAnchor="middle" className="fill-muted-foreground text-[11px]">hash → password</text>
        <text x="323" y="98" textAnchor="middle" className="fill-muted-foreground text-[11px]">already computed</text>
        <path d="M416 75 H476" className="stroke-primary" strokeWidth="2" />
        <rect x="484" y="40" width="144" height="70" rx="12" className="fill-card stroke-border" strokeWidth="2" />
        <text x="556" y="70" textAnchor="middle" className="fill-foreground text-[13px] font-medium">Password found</text>
        <text x="556" y="90" textAnchor="middle" className="fill-muted-foreground text-[11px]">if it was stored</text>
      </svg>
    </div>
  )
}

function StuffingDiagram() {
  return (
    <MiniFlow
      boxes={[
        { title: "One site leaks", detail: "Username and password pairs are stolen." },
        { title: "Bots replay them", detail: "The same pair is tried on many other sites." },
        { title: "Reuse opens accounts", detail: "A unique password stops the chain." },
      ]}
    />
  )
}

function BruteForceDiagram() {
  return (
    <MiniFlow
      boxes={[
        { title: "Try combinations", detail: "aaaa, aaab, aaac, and so on." },
        { title: "Length multiplies work", detail: "Each extra character adds many more guesses." },
        { title: "Short passwords fall first", detail: "Long random passwords take far longer." },
      ]}
    />
  )
}

function PhishingDiagram() {
  return (
    <MiniFlow
      boxes={[
        { title: "Fake login page", detail: "The attacker asks you to type the password." },
        { title: "You hand it over", detail: "No hash cracking is needed." },
        { title: "Reuse spreads damage", detail: "A unique password limits what they can open." },
      ]}
    />
  )
}

function ReuseDiagram() {
  return (
    <MiniFlow
      boxes={[
        { title: "Same password everywhere", detail: "Email, shop, and bank share one secret." },
        { title: "One leak is enough", detail: "The attacker already has the password." },
        { title: "Every reused account opens", detail: "Unique passwords contain the damage." },
      ]}
    />
  )
}

function WeakPasswordDiagram() {
  return (
    <div className="grid gap-3 rounded-2xl border bg-muted/30 p-4 sm:grid-cols-3">
      <div className="rounded-xl bg-card p-3 shadow-sm">
        <p className="text-xs tracking-wide text-muted-foreground uppercase">Weak password</p>
        <p className="mt-1 font-mono text-sm">password123</p>
        <p className="mt-2 text-sm text-muted-foreground">Short, common, and easy to look up.</p>
      </div>
      <div className="rounded-xl bg-card p-3 shadow-sm">
        <p className="text-xs tracking-wide text-muted-foreground uppercase">What an attacker does</p>
        <p className="mt-1 text-sm font-medium">Wordlist, then leak search</p>
        <p className="mt-2 text-sm text-muted-foreground">No need to guess every possible string.</p>
      </div>
      <div className="rounded-xl bg-card p-3 shadow-sm">
        <p className="text-xs tracking-wide text-muted-foreground uppercase">Result</p>
        <p className="mt-1 text-sm font-medium text-destructive">Account opened</p>
        <p className="mt-2 text-sm text-muted-foreground">Reuse then spreads the damage.</p>
      </div>
    </div>
  )
}

function GuideRow({ name, text }: { name: string; text: string }) {
  return (
    <div className="rounded-xl border p-3">
      <p className="text-sm font-medium">{name}</p>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
  )
}
