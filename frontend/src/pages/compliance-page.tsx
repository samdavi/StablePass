import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import {
  ArrowUpIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  ExternalLinkIcon,
  Gamepad2Icon,
  LayersIcon,
  ListTreeIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from "lucide-react"

import { ComplianceBodyLogo, ComplianceRegionIcon } from "@/components/compliance-logos"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

type StandardItem = {
  id: string
  anchor: string
  shortName: string
  name: string
  region: string
  minLength: string
  complexity: string
  breachCheck: string
  rotation: string
  storageHash: string
  summary: string
  requirements: string[]
  url: string
  presetId: string
}

const COMPLIANCE_STANDARDS: StandardItem[] = [
  {
    id: "nist",
    anchor: "std-nist",
    shortName: "NIST SP 800-63B-4",
    name: "NIST SP 800-63B-4 (Digital Identity Guidelines)",
    region: "United States / Global Benchmark",
    minLength: "15+ chars standalone (8+ with MFA)",
    complexity: "No arbitrary composition rules",
    breachCheck: "Mandatory blocklist of breached & common passwords",
    rotation: "No periodic rotation unless breach suspected",
    storageHash: "Salted Argon2id, scrypt, PBKDF2, or bcrypt",
    summary:
      "The modern gold standard for authentication policy. Prioritises length and compromised-password screening over frustrating character-mix rules or forced expiry.",
    requirements: [
      "Minimum 15 characters when used as a single factor; 8+ characters when paired with MFA.",
      "Allow passwords up to at least 64 characters including spaces and Unicode characters.",
      "Check against compromised, dictionary, repetitive, and context-specific wordlists.",
      "Never require mandatory character-class rules, password hints, or periodic rotation.",
    ],
    url: "https://pages.nist.gov/800-63-4/sp800-63b.html",
    presetId: "nist",
  },
  {
    id: "owasp",
    anchor: "std-owasp",
    shortName: "OWASP Auth & ASVS 5.0",
    name: "OWASP Authentication Cheat Sheet & ASVS 5.0",
    region: "Global Application Security",
    minLength: "15+ chars standalone (8+ with MFA)",
    complexity: "No composition rules required",
    breachCheck: "Mandatory breach-corpus screening",
    rotation: "Only on confirmed or suspected compromise",
    storageHash: "Argon2id (m=19 MiB, t=2, p=1), scrypt, bcrypt, or PBKDF2 (600k)",
    summary:
      "Developer-focused web security guidance specifying both user-facing password rules and exact server-side hashing parameters.",
    requirements: [
      "Require 15+ characters standalone (8+ minimum only when MFA is always enforced).",
      "Permit at least 64 characters without truncating passwords or blocking paste.",
      "Screen against breached password corpuses (e.g., Have I Been Pwned k-anonymity).",
      "Store passwords with Argon2id (or scrypt / PBKDF2-HMAC-SHA256 at 600,000+ iterations) + unique salt.",
    ],
    url: "https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html",
    presetId: "owasp",
  },
  {
    id: "cisa",
    anchor: "std-cisa",
    shortName: "CISA",
    name: "CISA — Use Strong Passwords (Secure Our World)",
    region: "United States (Federal & Public)",
    minLength: "16+ characters",
    complexity: "Long, random, and unique (or random passphrase)",
    breachCheck: "Never reuse across accounts",
    rotation: "Replace immediately if breached",
    storageHash: "Password manager + phishing-resistant MFA",
    summary:
      "Practical public and enterprise guidance from the U.S. Cybersecurity and Infrastructure Security Agency focused on long, unique credentials.",
    requirements: [
      "Use at least 16 characters — longer is always stronger against offline cracking.",
      "Make every password completely random (or a string of unrelated random words) and unique per site.",
      "Avoid sequential patterns, keyboard walks, personal details, and corporate Word123! masks.",
      "Pair with a password manager and enable MFA wherever supported.",
    ],
    url: "https://www.cisa.gov/secure-our-world/use-strong-passwords",
    presetId: "cisa",
  },
  {
    id: "ncsc",
    anchor: "std-ncsc",
    shortName: "UK NCSC",
    name: "UK NCSC Password Guidance (Three Random Words)",
    region: "United Kingdom",
    minLength: "16+ chars or 3 random words",
    complexity: "Avoid forced complexity rules",
    breachCheck: "Deny-list common & leaked passwords",
    rotation: "No regular forced expiry",
    storageHash: "Slow salted KDF + brute-force rate limiting",
    summary:
      "Guidance from the UK National Cyber Security Centre advocating memorable three-random-word passphrases and system-side deny lists.",
    requirements: [
      "Prefer three random words (or 16+ random characters) over short complex passwords.",
      "Implement server-side deny-lists blocking top leaked and predictable passwords.",
      "Stop enforcing arbitrary expiry intervals that drive predictable Season2026! rotations.",
      "Allow password managers and paste into password fields.",
    ],
    url: "https://www.ncsc.gov.uk/collection/passwords/updating-your-approach",
    presetId: "ncsc",
  },
  {
    id: "pcidss",
    anchor: "std-pcidss",
    shortName: "PCI DSS v4.0.1",
    name: "PCI DSS v4.0.1 (Requirement 8.3.6)",
    region: "Global Payment Card Industry",
    minLength: "12+ characters (8+ only if unsupported)",
    complexity: "Both alphabetic and numeric characters required",
    breachCheck: "Must not match previous 4 passwords or vendor defaults",
    rotation: "Every 90 days unless dynamic/MFA analysis is used",
    storageHash: "Strong one-way salted cryptography (Argon2 / PBKDF2 / bcrypt)",
    summary:
      "Mandatory standard for organisations storing, processing, or transmitting payment card data. Version 4.0.1 raised the minimum from 7 to 12 characters.",
    requirements: [
      "Minimum length of 12 characters (mandatory since 31 March 2025; 8+ only where technically unsupported).",
      "Must contain both alphabetic and numeric characters (Req. 8.3.6).",
      "Lock accounts after max 10 invalid attempts for at least 30 minutes (Req. 8.3.4).",
      "Prevent reuse of the last 4 passwords and remove all vendor default credentials.",
    ],
    url: "https://www.pcisecuritystandards.org/document_library/",
    presetId: "pcidss",
  },
  {
    id: "iso27001",
    anchor: "std-iso27001",
    shortName: "ISO/IEC 27001:2022",
    name: "ISO/IEC 27001:2022 & ISO 27002 (Control 5.17)",
    region: "International ISMS Standard",
    minLength: "Risk-based (12+ chars industry norm)",
    complexity: "Risk-based — block easily guessable strings",
    breachCheck: "Prohibit dictionary, personal & compromised passwords",
    rotation: "Only on compromise or elevated risk",
    storageHash: "Protected in transit and encrypted/hashed at rest",
    summary:
      "International information security management standard requiring organisations to enforce documented authentication quality rules under Annex A Control 5.17.",
    requirements: [
      "Enforce minimum quality (typically 12+ characters) aligned with organisational risk.",
      "Reject passwords based on dictionary words, default credentials, walks, or predictable masks.",
      "Require immediate change of temporary/onboarding passwords at first login.",
      "Protect authentication secrets in transit and at rest with strong cryptography.",
    ],
    url: "https://www.iso.org/standard/27001",
    presetId: "iso27001",
  },
  {
    id: "soc2",
    anchor: "std-soc2",
    shortName: "SOC 2",
    name: "SOC 2 Trust Services Criteria (CC6.1 / CC6.2)",
    region: "United States / Global SaaS Audits",
    minLength: "12+ chars typical audit baseline",
    complexity: "3+ character classes (or NIST-aligned 15+ length)",
    breachCheck: "Blocklist & unique credentials expected",
    rotation: "Event-driven (compromise / role change)",
    storageHash: "Strong salted KDF + MFA for production access",
    summary:
      "AICPA auditing framework evaluating logical access security for SaaS and cloud providers. Auditors test enforcement of documented password and MFA policies.",
    requirements: [
      "Enforce strong minimum length (12+ chars) and 3+ character classes across identity providers.",
      "Block common breached passwords and corporate Word123! masks.",
      "Require MFA for administrative, production, and sensitive customer data access.",
      "Enforce account lockout, session timeouts, and timely credential revocation on offboarding.",
    ],
    url: "https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2",
    presetId: "soc2",
  },
  {
    id: "hipaa",
    anchor: "std-hipaa",
    shortName: "HIPAA",
    name: "HIPAA Security Rule (45 CFR §164.312)",
    region: "United States Healthcare",
    minLength: "12+ chars (aligned with NIST SP 800-66)",
    complexity: "Aligned with NIST 800-63B — block common & personal patterns",
    breachCheck: "Screening & unique user IDs required",
    rotation: "Change on suspected compromise or workforce change",
    storageHash: "Strong encryption & salted hashing protecting ePHI",
    summary:
      "Federal safeguard rule for electronic Protected Health Information (ePHI). HHS maps technical authentication controls directly to NIST SP 800-63B and SP 800-66.",
    requirements: [
      "Assign unique user identifiers and enforce strong 12+ character authentication.",
      "Prohibit common words, dates, seasonal rotations, and predictable policy masks.",
      "Combine strong passwords with MFA for remote and clinical ePHI access.",
      "Maintain audit trails, automatic logoff, and rapid credential revocation.",
    ],
    url: "https://www.hhs.gov/hipaa/for-professionals/security/index.html",
    presetId: "hipaa",
  },
  {
    id: "cyberessentials",
    anchor: "std-cyberessentials",
    shortName: "UK Cyber Essentials",
    name: "UK Cyber Essentials & Cyber Essentials Plus",
    region: "United Kingdom (NCSC / IASME)",
    minLength: "12+ chars (15+ without brute-force protection)",
    complexity: "No arbitrary complexity — use 3 random words",
    breachCheck: "Must block common/top-100k password lists",
    rotation: "No regular forced password expiry",
    storageHash: "MFA mandatory for cloud services & admin accounts",
    summary:
      "UK government-backed certification protecting organisations from common internet-based attacks, with strict technical requirements for password-based authentication.",
    requirements: [
      "Minimum 12 characters with brute-force protection (or 15+ characters without it).",
      "Automatically reject common, sequential, and keyboard-walk passwords.",
      "Mandatory MFA on all cloud services, remote access, and administrative accounts.",
      "Change every default manufacturer password before connecting devices to the network.",
    ],
    url: "https://www.ncsc.gov.uk/cyberessentials/overview",
    presetId: "cyberessentials",
  },
  {
    id: "cis",
    anchor: "std-cis",
    shortName: "CIS Controls v8.1",
    name: "CIS Critical Security Controls v8.1 (Control 5.2)",
    region: "Global Enterprise Benchmark",
    minLength: "14+ chars standalone (8+ with MFA)",
    complexity: "Unique passwords; no predictable patterns",
    breachCheck: "Prevent reuse & default credentials",
    rotation: "Change only on compromise (avoid arbitrary rotation)",
    storageHash: "Strong salted hashing + MFA everywhere feasible",
    summary:
      "Prescriptive, prioritised cybersecurity safeguards widely used across enterprise IT and government audits.",
    requirements: [
      "Safeguard 5.2: Minimum 14 characters for accounts without MFA (8+ characters when MFA is enabled).",
      "Require unique passwords per system and block common, walk, and corporate-mask patterns.",
      "Eliminate all vendor defaults and shared administrative credentials (Control 5.1 / 5.4).",
      "Enforce MFA for all remote access, admin accounts, and externally exposed apps (Control 6.3–6.5).",
    ],
    url: "https://www.cisecurity.org/controls/v8",
    presetId: "cis",
  },
  {
    id: "gdpr_nis2",
    anchor: "std-gdpr-nis2",
    shortName: "GDPR & NIS2",
    name: "EU/UK GDPR (Art. 32) & NIS2 Directive (Art. 21)",
    region: "European Union & United Kingdom",
    minLength: "12+ chars & 60+ bits effective entropy",
    complexity: "Risk-appropriate strength against modern cracking",
    breachCheck: "Prevent credential stuffing & breached reuse",
    rotation: "On compromise or risk trigger",
    storageHash: "State-of-the-art KDF (Argon2id / scrypt) + MFA",
    summary:
      "Legal mandates requiring 'appropriate technical and organisational measures' (GDPR Art. 32) and strong authentication/access controls (NIS2 Art. 21) for critical and personal data.",
    requirements: [
      "Apply state-of-the-art password strength (12+ chars & 60+ bits effective entropy) matched to data risk.",
      "Defend against credential stuffing by blocking leaked, seasonal, and corporate-mask passwords.",
      "Use MFA or continuous authentication where appropriate under NIS2 Art. 21(2)(j).",
      "Hash stored credentials with modern memory-hard algorithms to mitigate breach impact.",
    ],
    url: "https://eur-lex.europa.eu/eli/dir/2022/2555/oj",
    presetId: "gdpr_nis2",
  },
  {
    id: "bsi_anssi",
    anchor: "std-bsi-anssi",
    shortName: "BSI & ANSSI",
    name: "BSI IT-Grundschutz (Germany) & ANSSI (France)",
    region: "Germany / France / EU",
    minLength: "12+ chars & 64+ bits entropy (16+ passphrase)",
    complexity: "3+ character classes or long high-entropy passphrase",
    breachCheck: "Block dictionary, breach & keyboard-walk patterns",
    rotation: "No periodic rotation when strong & unique",
    storageHash: "Argon2id / scrypt with strong per-user salt",
    summary:
      "Authoritative European national cybersecurity agency standards defining clear cryptographic entropy benchmarks (64+ bits standard, 80–100+ bits high-risk).",
    requirements: [
      "ANSSI recommends >= 64 bits effective entropy for standard accounts (12+ mixed random chars) and 80–100+ bits for high-risk secrets.",
      "BSI IT-Grundschutz (ORP.4) favours long passphrases or random manager-generated passwords with 3+ classes.",
      "Reject dictionary words, keyboard walks, and predictable transformations.",
      "Do not enforce periodic password rotation unless a compromise has occurred.",
    ],
    url: "https://cyber.gouv.fr/en/publications/recommendations-concerning-multifactor-authentication-and-passwords",
    presetId: "bsi_anssi",
  },
]

type PatternPillar = {
  number: string
  anchor: string
  title: string
  checksCount: number
  summary: string
  checks: string[]
  examples: string[]
}

const PATTERN_PILLARS: PatternPillar[] = [
  {
    number: "1",
    anchor: "pillar-1",
    title: "Structural & Policy Masks",
    checksCount: 8,
    summary:
      "Catches predictable templates people create when forced to satisfy old complexity rules — the exact masks Hashcat and John the Ripper test first.",
    checks: [
      "Corporate classic mask (Word123!)",
      "Predictable trailing symbol (!, ?, ., $, *, @, #)",
      "Leading-capital-only (Password123)",
      "Trailing digits or year (1, 123, 69, 99, 007, 2026)",
      "Symbol wrappers / bookends (!secret!, *admin*)",
      "Character-class clustering (zero interleaving)",
      "Minimum-length hugging (exactly 8, 10, or 12 chars)",
      "Single-separator compound (blue-sky, coffee_time)",
    ],
    examples: ["Spring2026!", "Welcome1!", "*admin*", "abcdefg1234!@", "blue-sky"],
  },
  {
    number: "2",
    anchor: "pillar-2",
    title: "Keyboard & Spatial Patterns",
    checksCount: 3,
    summary:
      "Detects 2D physical walks across regional keyboard layouts, shifted number-row walks, 3×3 numpad shapes, 1-key shift ciphers, and phone T9 keypad words.",
    checks: [
      "2D, shifted, numpad & non-QWERTY walks (QWERTY, AZERTY, QWERTZ, Dvorak, Colemak)",
      "Keyboard-shift cipher (word typed 1 key left/right/up/down)",
      "Mobile / T9 keypad mapping (5683 = love, 4663 = home)",
    ],
    examples: ["!QAZ@WSX", "1qaz2wsx", "poiuyt", "147852", "azerty", "5683"],
  },
  {
    number: "3",
    anchor: "pillar-3",
    title: "Word Mutations & Cracking Rules",
    checksCount: 8,
    summary:
      "Normalises passwords the same way automated cracking rulesets do — reversing, de-leeting, restoring vowels, and stripping prefixes/suffixes before testing.",
    checks: [
      "L33tspeak substitutions (@, 3, 0, 1, $)",
      "Reversed dictionary word",
      "Doubled, repeated, or mirrored palindrome string",
      "Disemvoweled (vowel-stripped) word",
      "Common prefix, suffix, or inflection (my-, -rocks, -ing)",
      "Alternating / SpongeBob case",
      "Phonetic & text-speak shorthand",
      "ROT13 / substitution cipher",
    ],
    examples: ["P@ssw0rd", "drowssap", "psswrd", "PaSsWoRd", "4ever", "cnffjbeq"],
  },
  {
    number: "4",
    anchor: "pillar-4",
    title: "Calendar, Seasonal & Personal Numbers",
    checksCount: 5,
    summary:
      "Flags time-based workplace rotation clichés, holidays, dates, phone numbers, postcodes, and national ID patterns that targeted attackers guess immediately.",
    checks: [
      "Season + Year rotation cliché",
      "Month or day of the week",
      "Holiday or seasonal event",
      "Date or year",
      "Phone, postcode, or SSN/NI ID format",
    ],
    examples: ["Winter2026!", "December26", "Halloween", "1998-05-14", "SW1A1AA"],
  },
  {
    number: "5",
    anchor: "pillar-5",
    title: "Contextual, Service & Default Patterns",
    checksCount: 4,
    summary:
      "Blocks factory defaults, IT onboarding passwords, popular site/app names, device terms, and major geographic identifiers.",
    checks: [
      "Default / IT onboarding credential",
      "Popular site, app, or company name",
      "Tech & device vocabulary",
      "City, country, or street identifier",
    ],
    examples: ["changeme", "Netflix2026!", "macbook", "cisco", "London123!"],
  },
  {
    number: "6",
    anchor: "pillar-6",
    title: "Cultural, Personal & Multi-Word Patterns",
    checksCount: 11,
    summary:
      "Covers personal themes (family, pets, teams, fantasies), two-word combinators, famous quotes, foreign QWERTY transliterations, non-English leaks, and slang.",
    checks: [
      "Family & personal names",
      "Pet names",
      "Sports, teams, brands & fandoms",
      "Fantasies & cliché words",
      "Two-word combinator (bluedog, sunflower)",
      "Cliché passphrase or quote (correcthorsebatterystaple)",
      "Common acronym / initialism (yolo, asap, fomo)",
      "Cross-keyboard foreign transliteration (ghbdtn = привет)",
      "Common non-English / Pinyin password (contraseña, bonjour)",
      "Profanity or frustration phrase",
      "Zodiac, religious & motivational terms",
    ],
    examples: ["correcthorsebatterystaple", "ghbdtn", "bonjour", "ferrari", "scorpio"],
  },
  {
    number: "7",
    anchor: "pillar-7",
    title: "Mathematical, Numeric & Statistical Checks",
    checksCount: 9,
    summary:
      "Catches weak randomness even when no dictionary word matches — using RockYou substring screening, Shannon entropy, LZ77 compressibility, and n-gram scoring.",
    checks: [
      "Common / RockYou substring check",
      "Alphabetical or numeric sequence (linear & stepped)",
      "Repeated digit blocks & pairs (112233, 121212)",
      "Math constant or famous sequence (Pi, Euler, Fibonacci, powers of 2)",
      "Culturally significant number (1337, 42069, 007, 5201314)",
      "Unique character variety",
      "Shannon entropy & LZ77 compressibility",
      "Natural-language n-gram bigram score",
      "Hexadecimal or placeholder string (deadbeef, cafebabe)",
    ],
    examples: ["246810", "314159", "1337", "abababab1212", "deadbeef"],
  },
]

const TOTAL_PILLAR_CHECKS = PATTERN_PILLARS.reduce((sum, pillar) => sum + pillar.checksCount, 0)

export function CompliancePage() {
  const [activeTocId, setActiveTocId] = useState<string>(COMPLIANCE_STANDARDS[0].anchor)

  function scrollToAnchor(anchor: string) {
    const el = document.getElementById(anchor)
    if (!el) return
    const headerHeight = document.querySelector("header")?.getBoundingClientRect().height ?? 108
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerHeight - 20)
    window.scrollTo({ top, behavior: "smooth" })
  }

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "")
    if (hash) {
      setActiveTocId(hash)
      requestAnimationFrame(() => scrollToAnchor(hash))
    }
  }, [])

  // Scroll-spy: keep the active indicator in the floating right Table of Contents in sync
  useEffect(() => {
    const ids = [
      ...COMPLIANCE_STANDARDS.map((item) => item.anchor),
      ...PATTERN_PILLARS.map((pillar) => pillar.anchor),
    ]
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el))
    if (!elements.length) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible.length > 0 && visible[0].target.id) {
          setActiveTocId(visible[0].target.id)
        }
      },
      { rootMargin: "-16% 0px -68% 0px", threshold: 0.05 }
    )

    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  function jumpTo(anchor: string) {
    setActiveTocId(anchor)
    window.history.replaceState(null, "", `#${anchor}`)
    scrollToAnchor(anchor)
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const allTocEntries = [
    ...COMPLIANCE_STANDARDS.map((item) => ({ anchor: item.anchor, label: item.shortName })),
    ...PATTERN_PILLARS.map((pillar) => ({ anchor: pillar.anchor, label: pillar.title })),
  ]
  const activeIndex = Math.max(
    0,
    allTocEntries.findIndex((entry) => entry.anchor === activeTocId)
  )
  const progressPercent = Math.round(((activeIndex + 1) / allTocEntries.length) * 100)

  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_16.5rem]">
      {/* Main Content Column */}
      <div className="grid min-w-0 grid-cols-1 gap-8">
        {/* Hero */}
        <section className="animate-rise grid max-w-3xl gap-3">
          <p className="text-sm font-medium text-primary">Password compliance &amp; pattern reference</p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
            All 12 compliance standards &amp; {TOTAL_PILLAR_CHECKS} pattern checks, in one place.
          </h1>
          <p className="text-muted-foreground">
            Every industry standard below is built directly into StablePass — both as live Pass/Fail checks in{" "}
            <Link to="/analyse" className="font-medium text-primary underline-offset-4 hover:underline">
              Analyse
            </Link>{" "}
            and as one-click presets in{" "}
            <Link to="/generate" className="font-medium text-primary underline-offset-4 hover:underline">
              Generate
            </Link>
            . Use the Table of Contents to jump straight to any standard or pattern pillar.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild>
              <Link to="/generate">
                <SparklesIcon />
                Generate a compliant password
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/analyse">
                <ShieldCheckIcon />
                Check password compliance
              </Link>
            </Button>
          </div>
        </section>

        {/* Mobile & Tablet Table of Contents (always visible at top of page below xl) */}
        <Card id="mobile-toc" className="scroll-mt-36 border-primary/25 bg-primary/[0.03] xl:hidden">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <ListTreeIcon className="size-4 text-primary" />
              <CardTitle className="text-base">Table of Contents</CardTitle>
            </div>
            <CardDescription className="text-xs">
              Tap any standard or pattern pillar to jump straight to it.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Industry Compliance Standards
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:grid-cols-3">
                {COMPLIANCE_STANDARDS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => jumpTo(item.anchor)}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-card px-2.5 py-2 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-primary/10"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ComplianceBodyLogo id={item.id} size="xs" />
                      <span className="truncate leading-snug">{item.shortName}</span>
                    </span>
                    <ComplianceRegionIcon id={item.id} />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-2 border-t pt-3">
              <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                Pattern &amp; Weakness Pillars
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {PATTERN_PILLARS.map((pillar) => (
                  <button
                    key={pillar.number}
                    type="button"
                    onClick={() => jumpTo(pillar.anchor)}
                    className="flex items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:bg-primary/10"
                  >
                    <span className="leading-snug">{pillar.title}</span>
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">{pillar.checksCount}</span>
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Unified Section 1: All 12 Industry Compliance Standards */}
        <Card id="standards-table" className="min-w-0 scroll-mt-36">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheckIcon className="size-4 text-primary" />
                <CardTitle>Industry Password Compliance Standards</CardTitle>
              </div>
              <Badge variant="secondary">{COMPLIANCE_STANDARDS.length} standards</Badge>
            </div>
            <CardDescription>
              Major global, national, and sector password standards — with exact length, composition, breach screening,
              rotation, storage hashing, and a one-click StablePass generator preset.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="divide-y overflow-hidden rounded-xl border">
              {COMPLIANCE_STANDARDS.map((item) => (
                <article
                  key={item.id}
                  id={item.anchor}
                  className="grid scroll-mt-36 gap-4 p-4 transition-colors hover:bg-muted/15 sm:p-5"
                >
                  {/* Row 1: Official Logo + Standard Name + Action Buttons */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 flex-wrap items-center gap-3">
                      <ComplianceBodyLogo id={item.id} />
                      <div className="min-w-0 grid gap-1.5">
                        <h3 className="text-base font-semibold leading-snug text-foreground">{item.name}</h3>
                        <div>
                          <Badge variant="outline" className="inline-flex items-center gap-1.5 text-[11px] font-normal">
                            <ComplianceRegionIcon id={item.id} />
                            <span>{item.region}</span>
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-nowrap items-center gap-2">
                      <Button asChild size="sm" className="h-8 gap-1.5 px-3 text-xs whitespace-nowrap">
                        <Link to={`/generate?preset=${item.presetId}`}>
                          <SparklesIcon className="size-3.5 shrink-0" />
                          <span>Try preset</span>
                        </Link>
                      </Button>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium whitespace-nowrap text-primary transition-colors hover:bg-muted"
                      >
                        <span>Official guide</span>
                        <ExternalLinkIcon className="size-3.5 shrink-0" />
                      </a>
                    </div>
                  </div>

                  {/* Row 2: Clean Summary Description */}
                  <p className="text-sm leading-relaxed text-muted-foreground">{item.summary}</p>

                  {/* Row 3: Structured Specifications Grid */}
                  <div className="grid grid-cols-1 gap-3 rounded-xl border bg-muted/25 p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    <div className="grid content-start gap-0.5">
                      <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Minimum Length
                      </p>
                      <p className="font-medium text-foreground">{item.minLength}</p>
                    </div>
                    <div className="grid content-start gap-0.5">
                      <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Composition
                      </p>
                      <p className="text-foreground/90">{item.complexity}</p>
                    </div>
                    <div className="grid content-start gap-0.5">
                      <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Breach / Blocklist
                      </p>
                      <p className="text-foreground/90">{item.breachCheck}</p>
                    </div>
                    <div className="grid content-start gap-0.5">
                      <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Rotation
                      </p>
                      <p className="text-foreground/90">{item.rotation}</p>
                    </div>
                    <div className="grid content-start gap-0.5 sm:col-span-2">
                      <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Storage &amp; MFA
                      </p>
                      <p className="text-foreground/90">{item.storageHash}</p>
                    </div>
                  </div>

                  {/* Row 4: Key Requirements Checklist */}
                  <div className="grid gap-2">
                    <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Key Requirements
                    </p>
                    <ul className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                      {item.requirements.map((req) => (
                        <li key={req} className="flex items-start gap-2 leading-relaxed text-foreground/90">
                          <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{req}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Unified Section 2: All 7 Local Pattern & Weakness Pillars */}
        <Card id="patterns-table" className="min-w-0 scroll-mt-36">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <LayersIcon className="size-4 text-primary" />
                <CardTitle>Local Pattern &amp; Weakness Pillars</CardTitle>
              </div>
              <Badge variant="secondary">{TOTAL_PILLAR_CHECKS} local checks</Badge>
            </div>
            <CardDescription>
              Beyond length and compliance frameworks, StablePass runs {TOTAL_PILLAR_CHECKS} deterministic local checks
              across {PATTERN_PILLARS.length} categories in both{" "}
              <Link to="/analyse" className="font-medium text-primary underline-offset-4 hover:underline">
                Analyse
              </Link>{" "}
              and{" "}
              <Link to="/generate" className="font-medium text-primary underline-offset-4 hover:underline">
                Generate
              </Link>{" "}
              to block real-world cracking tricks before a password is ever used.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="divide-y overflow-hidden rounded-xl border">
              {PATTERN_PILLARS.map((pillar) => (
                <article
                  key={pillar.number}
                  id={pillar.anchor}
                  className="grid scroll-mt-36 gap-3.5 p-4 transition-colors hover:bg-muted/15 sm:p-5"
                >
                  {/* Row 1: Pillar Name + Check Count */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-foreground">{pillar.title}</h3>
                    <Badge variant="secondary" className="text-[11px]">
                      {pillar.checksCount} checks
                    </Badge>
                  </div>

                  {/* Row 2: Description */}
                  <p className="text-sm leading-relaxed text-muted-foreground">{pillar.summary}</p>

                  {/* Row 3: Exact Checks Enforced */}
                  <div className="grid gap-2">
                    <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Checks Enforced in StablePass
                    </p>
                    <ul className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                      {pillar.checks.map((check) => (
                        <li key={check} className="flex items-start gap-2 leading-relaxed text-foreground/90">
                          <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-primary" />
                          <span>{check}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Row 4: Blocked Examples */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="mr-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Blocked examples:
                    </span>
                    {pillar.examples.map((ex) => (
                      <code
                        key={ex}
                        className="break-all rounded-md border bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-foreground"
                      >
                        {ex}
                      </code>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Bottom CTA */}
        <Card className="border-primary/25 bg-primary/5">
          <CardHeader>
            <CardTitle>Put these standards into practice</CardTitle>
            <CardDescription>
              Generate a password pre-checked against any of the 12 compliance frameworks, audit an existing password
              locally across all {TOTAL_PILLAR_CHECKS} checks, or play the interactive security quiz.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/generate">
                <SparklesIcon />
                Open Generate
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/analyse">
                <ShieldCheckIcon />
                Open Analyse
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/quiz">
                <Gamepad2Icon />
                Play Crack the Vault
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Desktop Floating Right Table of Contents — clean, no numbering, no scrollbar */}
      <aside
        aria-label="On this page"
        className="hidden xl:block xl:sticky xl:top-[var(--app-sticky-top,6.75rem)]"
      >
        <div className="overflow-hidden rounded-xl border border-border/75 bg-card/90 shadow-xs backdrop-blur-md">
          <div className="h-0.5 w-full bg-muted">
            <div
              className="h-full bg-primary transition-[width] duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="px-3.5 py-3">
            <div className="mb-2 flex items-center justify-between gap-2 pb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-foreground uppercase">
                <ListTreeIcon className="size-3.5 text-primary" />
                Table of Contents
              </span>
              <button
                type="button"
                onClick={scrollToTop}
                title="Back to top"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ArrowUpIcon className="size-3" />
                Top
              </button>
            </div>

            <nav aria-label="Table of contents" className="grid gap-3">
              <div className="grid gap-1">
                <button
                  type="button"
                  onClick={() => jumpTo("standards-table")}
                  className="text-left text-[10px] font-semibold tracking-wider text-muted-foreground uppercase transition-colors hover:text-primary"
                >
                  Compliance Standards
                </button>
                <ul className="grid border-l border-border/80">
                  {COMPLIANCE_STANDARDS.map((item) => {
                    const active = activeTocId === item.anchor
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => jumpTo(item.anchor)}
                          className={`-ml-px flex w-full items-center justify-between gap-2 rounded-r-md border-l-2 py-[3.5px] pl-2.5 pr-1.5 text-left text-[11.5px] leading-snug transition-colors ${
                            active
                              ? "border-primary bg-primary/[0.08] font-semibold text-primary"
                              : "border-transparent text-muted-foreground hover:border-border hover:bg-muted/40 hover:text-foreground"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <ComplianceBodyLogo id={item.id} size="xs" />
                            <span className="truncate">{item.shortName}</span>
                          </span>
                          <ComplianceRegionIcon id={item.id} />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>

              <div className="grid gap-1 border-t border-border/60 pt-2.5">
                <button
                  type="button"
                  onClick={() => jumpTo("patterns-table")}
                  className="text-left text-[10px] font-semibold tracking-wider text-muted-foreground uppercase transition-colors hover:text-primary"
                >
                  Pattern Pillars
                </button>
                <ul className="grid border-l border-border/80">
                  {PATTERN_PILLARS.map((pillar) => {
                    const active = activeTocId === pillar.anchor
                    return (
                      <li key={pillar.number}>
                        <button
                          type="button"
                          onClick={() => jumpTo(pillar.anchor)}
                          className={`-ml-px flex w-full items-start justify-between gap-2 rounded-r-md border-l-2 py-[3.5px] pl-2.5 pr-1.5 text-left text-[11.5px] leading-snug transition-colors ${
                            active
                              ? "border-primary bg-primary/[0.08] font-semibold text-primary"
                              : "border-transparent text-muted-foreground hover:border-border hover:bg-muted/40 hover:text-foreground"
                          }`}
                        >
                          <span>{pillar.title}</span>
                          <span className="shrink-0 font-mono text-[10px] opacity-60">{pillar.checksCount}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </nav>
          </div>
        </div>
      </aside>
    </div>
  )
}
