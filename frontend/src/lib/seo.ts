/** Per-route SEO metadata (title, description, canonical, Open Graph & Twitter tags). */

export type RouteSeo = {
  title: string
  description: string
  canonicalPath: string
}

const SITE_ORIGIN = "https://stablepass.com"

const DEFAULT_SEO: RouteSeo = {
  title: "StablePass — Rainbow-Table-Safe Password Generator, Leak Checker & Analyser",
  description:
    "Generate strong, rainbow-table-safe passwords checked against Have I Been Pwned and public hash-lookup sources, check leaked passwords, analyse strength across 48 checks, and learn password security.",
  canonicalPath: "/",
}

export const ROUTE_SEO: Record<string, RouteSeo> = {
  "/": DEFAULT_SEO,
  "/generate": {
    title: "Generate a Secure Password — StablePass",
    description:
      "Create random, memorable, or pronounceable passwords automatically verified against Have I Been Pwned and public rainbow-table hash lookup sources.",
    canonicalPath: "/generate",
  },
  "/check": {
    title: "Check Leaked & Cracked Passwords — StablePass",
    description:
      "Check whether a password appears in public data breaches or reverse-hash rainbow tables across Have I Been Pwned, Weakpass, Gromweb, and more.",
    canonicalPath: "/check",
  },
  "/analyse": {
    title: "Password Strength Analyser (48 Checks) — StablePass",
    description:
      "Analyse password strength locally against 7 pillars of weakness patterns, NIST SP 800-63B-4, OWASP, CISA, and NCSC guidelines, plus estimated attacker cracking times.",
    canonicalPath: "/analyse",
  },
  "/understand": {
    title: "Understand Password Hashing, Salts & Attacks — StablePass",
    description:
      "A clear beginner-friendly guide to password hashing, rainbow tables, dictionary attacks, credential stuffing, phishing, and NIST/OWASP password guidance.",
    canonicalPath: "/understand",
  },
  "/quiz": {
    title: "Crack the Vault — Interactive Password Security Quiz | StablePass",
    description:
      "Learn how password hashing, SQL injection hash leaks, rainbow tables, and credential stuffing work in a free 7-stage interactive quiz with a downloadable PDF certificate.",
    canonicalPath: "/quiz",
  },
  "/news": {
    title: "Live Data Breach & Password Leak News — StablePass",
    description:
      "Track live Have I Been Pwned breach figures and the latest cybersecurity data-breach headlines in one place.",
    canonicalPath: "/news",
  },
  "/about": {
    title: "About StablePass — Open-Source Password Security Tool",
    description:
      "Learn how StablePass works, why it was built, and how it protects your privacy without storing passwords.",
    canonicalPath: "/about",
  },
  "/contact": {
    title: "Contact — StablePass",
    description:
      "Send feedback, report an issue, or contribute to StablePass on GitHub.",
    canonicalPath: "/contact",
  },
}

function setMetaTag(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement("meta")
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute("content", content)
}

export function applyRouteSeo(pathname: string) {
  const normalized = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname
  const seo = ROUTE_SEO[normalized] ?? DEFAULT_SEO
  const canonicalUrl = `${SITE_ORIGIN}${seo.canonicalPath}`

  document.title = seo.title
  setMetaTag("name", "description", seo.description)
  setMetaTag("property", "og:title", seo.title)
  setMetaTag("property", "og:description", seo.description)
  setMetaTag("property", "og:url", canonicalUrl)
  setMetaTag("name", "twitter:title", seo.title)
  setMetaTag("name", "twitter:description", seo.description)

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!canonical) {
    canonical = document.createElement("link")
    canonical.setAttribute("rel", "canonical")
    document.head.appendChild(canonical)
  }
  canonical.setAttribute("href", canonicalUrl)
}
