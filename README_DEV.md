# StablePass — Developer & Architecture Guide (`README_DEV.md`)

> A technical deep dive into how **StablePass** is engineered: system architecture, technology selection, security & privacy controls, performance optimizations, fail-fast mechanisms, API design, and CI/CD deployment.

For end-user documentation, screenshots, and Docker quick-start instructions, see [`README.md`](README.md).

---

## Table of Contents

1. [Design Principles](#1-design-principles)
2. [System Architecture](#2-system-architecture)
3. [Technology Selection & Trade-Offs](#3-technology-selection--trade-offs)
4. [Codebase Structure & Modularity](#4-codebase-structure--modularity)
5. [Password Security & Cryptographic Engineering](#5-password-security--cryptographic-engineering)
6. [Performance, Fail-Fast Design & Anti-Hang Reliability](#6-performance-fail-fast-design--anti-hang-reliability)
7. [API Architecture, CORS, Security & Rate Limiting](#7-api-architecture-cors-security--rate-limiting)
8. [SEO, Structured Data & AI Search Discoverability](#8-seo-structured-data--ai-search-discoverability)
9. [Containerization & CI/CD Release Pipeline](#9-containerization--cicd-release-pipeline)
10. [Local Development & Verification](#10-local-development--verification)

---

## 1. Design Principles

Every engineering decision in StablePass traces back to five core principles:

1. **Zero Persistence by Design (Stateless Security):** StablePass has no database and no user accounts. Passwords are never written to disk, never stored in session cookies, never logged, and password endpoints explicitly return `Cache-Control: no-store`.
2. **Real-World Resilience Over Naive Complexity:** Password meters that only count character classes mark `Spring2026!` as "strong". StablePass combines cryptographic randomness (`secrets`), a 7-pillar / 48-check cracking-rule engine, 12 industry compliance frameworks, and live breach/rainbow-table verification.
3. **Fail Fast, Never Hang:** Impossible generation configurations fail mathematically in `< 2 ms` before any generation or outbound network I/O begins. All outbound lookups are bounded by per-request timeouts, host-level circuit breaking, hard wall-clock deadlines, and watchdog threads.
4. **Single-Container Simplicity:** Both the compiled React SPA and the Flask API ship inside one lightweight Docker image, avoiding split CORS/deployment drift while still serving fast static assets with immutable caching.
5. **Constrained-Cloud Reliability:** Engineered to run reliably on a single-worker, memory- and CPU-constrained container (e.g., Render Starter / small VPS) as well as local Docker with zero external infrastructure dependencies (no Redis, no PostgreSQL, no message broker required).

---

## 2. System Architecture

```mermaid
flowchart LR
    subgraph Clients["Clients"]
        Browser["Web Browser (React 19 SPA)"]
        External["External API Clients (cURL / JS / Python / Postman)"]
    end

    subgraph App["Single Container (Gunicorn gthread: 1 worker, 8 threads)"]
        Guard["Request Guard\n(CSRF, Origin, ProxyFix,\n64KB Cap, Rate Limiter)"]
        SPA["SPA & SSR Meta Injector\n(frontend.py)"]
        StreamAPI["Interactive NDJSON Streams\n(/process-stream, /processchecker-stream,\n/analyze-password-stream)"]
        DevAPI["Public JSON REST API\n(/dev/generate, /dev/check,\n/dev/analyse, /dev/compliance,\n/dev/openapi.json)"]

        subgraph Core["Domain Engines (Stateless Python)"]
            Gen["generation.py\n(CSPRNG + Feasibility + Filter)"]
            Pat["password_patterns.py\n(7 Pillars · 48 Checks)"]
            Ana["password_analysis.py\n(Entropy + 12 Standards + KDFs)"]
            Hash["hashing.py\n(13 Digests + RFC 1320 MD4/NTLM)"]
            Look["hash_lookup.py\n(Thread Pool + Deadlines +\nHost Circuit Breaker)"]
            Guide["guidelines.py\n(24h Cached Rules + Fallback)"]
        end
    end

    subgraph Upstream["External Public Sources"]
        HIBP["Have I Been Pwned\n(k-Anonymity Range API)"]
        Tables["Public Hash-Lookup Sources\n(Weakpass, Gromweb, HashDecryption,\nCrackCrypt, NTLM.PW)"]
        Docs["Published Guidance & Feeds\n(NIST, OWASP, CISA, NCSC, RSS)"]
    end

    Browser --> Guard
    External --> Guard
    Guard --> SPA
    Guard --> StreamAPI
    Guard --> DevAPI

    StreamAPI --> Gen
    StreamAPI --> Ana
    StreamAPI --> Look
    DevAPI --> Gen
    DevAPI --> Ana
    DevAPI --> Look

    Gen --> Pat
    Gen --> Ana
    Ana --> Pat
    Ana --> Hash
    Ana --> Guide
    Look --> HIBP
    Look --> Tables
    Guide --> Docs
```

### Request Lifecycles

- **Page Navigation (`GET /`, `/generate`, `/compliance`, `/dev`, etc.):** Flask serves `frontend/dist/index.html` with server-side per-route `<title>`, `<meta description>`, `<link rel="canonical">`, Open Graph/Twitter tags, per-route `BreadcrumbList` JSON-LD, and an inline `window.__STABLEPASS_BOOTSTRAP__` JSON payload containing the CSRF token, hash/site metadata, and live guideline thresholds — eliminating an extra client bootstrap round-trip on first paint.
- **Interactive Lookups (`POST /process-stream`, `/processchecker-stream`):** Stream newline-delimited JSON (`application/x-ndjson`) events in real time (`candidate_rejected`, `attempt_start`, `site_start`, `site_result`, `attempt_result`, `complete`) so users watch every compliance check and rainbow-table query live and can click **Stop** at any millisecond.
- **Developer JSON API (`GET`/`POST /dev/*`):** Stateless, CORS-enabled JSON endpoints with no CSRF cookie requirement, protected by per-IP rate limits, concurrency semaphores, and a 15-second hard deadline.

---

## 3. Technology Selection & Trade-Offs

### Backend Stack

| Technology | Version | Role | Why Chosen Over Alternatives |
| :--- | :--- | :--- | :--- |
| **Python** | 3.12 (Docker) / 3.9+ | Runtime | Native `hashlib` (OpenSSL), `secrets` CSPRNG, `zlib` (LZ77 compressibility), zero-dependency `urllib`/`threading`, rapid iteration for security heuristics. |
| **Flask** | `3.0.3` | Web framework & API | Lightweight, explicit control over streaming generators (`stream_with_context`), zero forced ORM/migrations (critical for a stateless privacy tool), tiny memory footprint vs Django. |
| **Gunicorn (`gthread`)** | `23.0.0` | Linux WSGI server | Configured with **`workers = 1, threads = 8`**. Keeping 1 worker guarantees in-memory rate limits, lookup-cancellation events, and concurrency semaphores stay 100% consistent without requiring Redis; 8 threads keep concurrent I/O-bound lookups and NDJSON streams non-blocking. |
| **Waitress** | `3.0.2` | Windows WSGI server | Pure-Python multi-threaded WSGI fallback for local Windows environments where `gunicorn` is unavailable. |
| **argon2-cffi** | `23.1.0` | Argon2id hashing | Reference CFFI binding for OWASP's #1 recommended memory-hard password KDF (used for live storage-hash demonstrations in Analyse). |
| **bcrypt** | `4.2.1` | bcrypt hashing | Industry-standard legacy KDF for storage comparison demonstrations. |

> **Why zero HTTP client packages (`requests` / `httpx`)?**  
> StablePass uses Python's stdlib `urllib.request` with custom `SSLContext`, bounded timeouts, and explicit thread pools. That keeps the Python dependency tree to just **5 packages** (`requirements.txt`), minimizing supply-chain surface area and Docker image size.

### Frontend Stack & UI Standard

| Technology | Version | Role | Why Chosen Over Alternatives |
| :--- | :--- | :--- | :--- |
| **React** | `19.3.1` | UI library | Predictable declarative state for complex multi-step streams, live password analysis, and interactive playground controls. |
| **TypeScript** | `~6.0.2` | Static typing | Strict compile-time safety (`tsc -b`) across NDJSON stream events, 12 compliance presets, YAML/URL config schemas, and API payloads. |
| **Vite** | `8.x` | Build & bundler | Sub-second production builds (`~750 ms`), native ESM dev server, and automatic chunk splitting (`React.lazy` for the interactive Quiz page so heavy animation libraries never slow down the main app). |
| **Tailwind CSS v4** | `4.x` | Styling system | Utility-first CSS with OKLCH design tokens, dark mode via class strategy, zero runtime CSS-in-JS cost, and consistent spacing/responsive breakpoints (`sm`, `md`, `lg`, `xl`). |
| **shadcn/ui + Radix UI** | `4.24.1` / `1.10.1` | Component & accessibility standard | Accessible WAI-ARIA primitives (Dialogs, Sheets, Sliders, Checkboxes, Accordions, Tooltips, RadioGroups) owned directly inside `frontend/src/components/ui/` — full theme control without fighting third-party stylesheet overrides (a key reason we built a native Swagger-style explorer on `/dev` instead of embedding `swagger-ui-react`). |
| **React Router** | `7.18.8` | Client routing | Declarative SPA routing, query-string config sharing (`useSearchParams`), seamless route state hand-off (prefilling Analyse from Generate/Check), and clean legacy redirects (`/analyze` → `/analyse`, `/contact` → `/about#contact`). |
| **Geist Variable Font** | `6.0.1` | Typography | Self-hosted via `@fontsource-variable/geist` — zero third-party Google Fonts tracking requests. |
| **lucide-react** | `1.96.0` | Iconography | Tree-shakable, crisp SVG icons matching shadcn/ui stroke weight. |
| **sonner** | `2.0.8` | Toast notifications | Clean non-blocking feedback for clipboard copies, rate-limit warnings, stop actions, and applied presets. |
| **jsPDF** | `4.2.1` | Client-side PDF generation | Generates styled PDF Security Reports and Quiz Certificates **100% in the browser** — sensitive generated passwords never leave the client to render a PDF on the server. |
| **@dnd-kit** & **animejs** | `6.3.1` / `5.1.0` | Interactive Quiz UX | Accessible pointer/keyboard/touch drag-and-drop and smooth state transitions inside the lazy-loaded `Crack the Vault` security quiz. |

---

## 4. Codebase Structure & Modularity

The codebase enforces strict separation between **HTTP transport**, **security middleware**, and **pure domain logic**:

```text
StablePass/
├── app.py                          # WSGI entrypoint (create_app() + dev runner)
├── gunicorn.conf.py                # Production Gunicorn config (1 worker, 8 gthreads, 300s timeout)
├── Dockerfile                      # 2-stage build (Node 22 Alpine -> Python 3.12-slim)
├── render.yaml                     # Render Blueprint (Docker service + /healthz + env vars)
├── requirements.txt                # Minimal 5-package Python dependency list
├── stablepass/                     # Backend Python package
│   ├── __init__.py                 # Flask app factory, request_guard wiring, background refreshers
│   ├── config.py                   # Shared paths, limits, env helpers
│   ├── request_guard.py            # CSRF, Origin/Referer, ProxyFix, 64KB cap, RateLimiter, LookupRegistry
│   ├── request_io.py               # Form/query parsing helpers for hash scope, lookup sites & modes
│   ├── responses.py                # NDJSON streaming helpers, 45s/15s stall watchdog, JSON builders
│   ├── frontend.py                 # SPA static serving + SSR per-route meta/BreadcrumbList injection
│   ├── hashing.py                  # 13 fast digests + RFC 1320 MD4 + NTLM + character counters
│   ├── hash_catalog.py             # Canonical hash field metadata
│   ├── hash_lookup.py              # Parallel multi-source lookup engine, HIBP k-anonymity, deadlines
│   ├── password_patterns.py        # Pure local 7-pillar / 48-check deterministic weakness engine
│   ├── password_analysis.py        # Effective entropy, 12-standard compliance, crack times, slow KDFs
│   ├── generation.py               # CSPRNG generator (random/memorable/pronounceable) + feasibility guard
│   ├── guidelines.py               # 24h live refresh of NIST/OWASP/CISA/NCSC rules + bundled fallback
│   ├── compliance_catalog.py       # Single source of truth for 12 standards & 7 pillars (/dev/compliance)
│   ├── breach_stats.py             # Cached HIBP annual breach statistics
│   ├── news.py                     # Cached cybersecurity RSS breach headlines
│   └── routes/                     # Thin HTTP route modules grouped by feature domain
│       ├── pages.py                # SPA routes, /robots.txt, /sitemap.xml, /llms.txt, /healthz
│       ├── generate.py             # /process & /process-stream
│       ├── check.py                # /processchecker & /processchecker-stream
│       ├── analyze.py              # /analyze-password & /analyze-password-stream
│       ├── dev.py                  # Public JSON API (/dev/generate, /check, /analyse, /compliance, /openapi.json)
│       ├── lookup.py               # /lookup-cancel (instant Stop + slot release)
│       ├── api.py                  # Bootstrap, news, breach stats, guidelines endpoints
│       └── game.py                 # Interactive quiz educational hash-reversal endpoint
└── frontend/                       # React + TypeScript + Vite SPA
    ├── index.html                  # @graph JSON-LD (WebSite, Org, WebApp, Sitelinks, FAQ), <noscript> SEO
    ├── public/
    │   ├── manifest.webmanifest    # Site identity manifest
    │   └── logos/compliance/       # 13 bundled official 1:1 square compliance body icons
    └── src/
        ├── App.tsx                 # Route definitions & lazy loading for GamePage
        ├── components/             # Reusable domain components (AppShell, LookupSettings, QuizCTA,
        │   │                       # ComplianceLogos, NumberStepper, StatusPane, TriedPasswords, etc.)
        │   └── ui/                 # Owned shadcn/ui + Radix primitives
        ├── lib/                    # Pure TS modules: api.ts, generate-config.ts (URL & YAML parser),
        │   │                       # lookup-session.ts, seo.ts, export-result.ts, confetti.ts
        │   └── ...
        └── pages/                  # Route pages: Home, Generate, Check, Analyse, Compliance,
                                    # Understand, Game (Quiz), News, Dev, About (& Contact)
```

### Why This Split Matters

- **Domain modules have zero Flask coupling:** `password_patterns.py`, `password_analysis.py`, `hashing.py`, and `hash_lookup.py` are pure Python functions that can be unit-tested directly and reused seamlessly by both the streaming UI routes (`/process-stream`) and the synchronous developer API (`/dev/generate`).
- **Single source of truth for compliance & lookup metadata:** `compliance_catalog.py` drives both `/dev/compliance` and `/dev/openapi.json` enum schemas; `HASH_TYPES` and `LOOKUP_SITE_OPTIONS` in `hash_lookup.py` drive both backend validation and the React UI via `window.__STABLEPASS_BOOTSTRAP__`.

---

## 5. Password Security & Cryptographic Engineering

### 1. Cryptographically Secure Generation (`stablepass/generation.py`)
- Uses Python's OS-backed CSPRNG (`secrets.choice`, `secrets.randbelow`) exclusively — never `random`.
- **Guaranteed character minimums without biased rejection loops:** Inserts required character counts directly, fills remaining slots from the combined pool, then performs a cryptographic **Fisher-Yates shuffle** so character classes are evenly interleaved (preventing zero-interleaving / `abc123!@` clustering).
- **Three generation styles:**
  - `random` (*Super Secure*): Full custom character classes, minimums, length `8–128`, optional ambiguous character exclusion (`0/O, 1/l/I, |`).
  - `memorable`: Unrelated random words from a curated 859-word list (excluding common password clichés) with custom word counts, separators, capitalisation, digits, and minimum length/character enforcement.
  - `pronounceable`: Random consonant-vowel syllable chunks with zero dictionary words.

### 2. 7-Pillar / 48-Check Deterministic Pattern Engine (`stablepass/password_patterns.py`)
Runs 100% locally in a few milliseconds without external APIs:
1. **Structural & Policy Masks (8 checks):** Corporate classic (`Word123!`), trailing symbols, leading-capital-only, trailing digits/years, symbol bookends (`*admin*`), zero-interleaving class clustering, minimum-length hugging (`8/10/12`), single-separator 2-word compounds.
2. **Keyboard & Spatial Patterns (3 checks):** 2D/vertical/zig-zag/reverse/shifted walks across QWERTY, AZERTY, QWERTZ, Dvorak, Colemak, and 3×3 numpads; 1-key keyboard-shift ciphers; mobile T9 keypad word mappings.
3. **Word Mutations & Cracking Rules (8 checks):** L33tspeak normalization, reversed words, doubled/repeated blocks & palindromes, disemvoweled (vowel-stripped) words, common prefixes/suffixes/inflections, SpongeBob alternating case, phonetic/SMS shorthand, ROT13 ciphers.
4. **Calendar, Seasonal & Personal Numbers (5 checks):** Season+Year clichés (`Winter2026!`), months/weekdays, holidays, dates/years, phone/postcode/SSN/NI formats.
5. **Contextual, Service & Default Patterns (4 checks):** IT/onboarding defaults (`changeme`, `admin`), major sites/brands, tech/device vocabulary, geographic identifiers.
6. **Cultural, Personal & Multi-Word Patterns (11 checks):** Family/pet/sports/fantasy terms, two-word combinators, cliché passphrases, acronyms, cross-keyboard foreign transliterations (e.g. Russian typed on QWERTY), non-English/Pinyin leaks, profanity/frustration phrases, zodiac/spiritual clichés.
7. **Mathematical, Numeric & Statistical Checks (9 checks):** RockYou/top-breach substring matching, linear & stepped numeric progressions, repeated digit blocks, mathematical constants (`314159`, Fibonacci, powers of 2), cultural numbers (`1337`, `007`), unique-character variety, Shannon entropy & `zlib` LZ77 compressibility ratio, English bigram naturalness score, hex placeholders (`deadbeef`).

### 3. 12 Industry Compliance Frameworks (`stablepass/password_analysis.py`)
Evaluates **25 Pass/Fail rules across 12 standards**: NIST SP 800-63B-4, OWASP Authentication Cheat Sheet & ASVS 5.0, CISA, UK NCSC, PCI DSS v4.0.1, ISO/IEC 27001:2022, SOC 2 (CC6.1/CC6.2), HIPAA Security Rule, UK Cyber Essentials, CIS Controls v8.1, EU/UK GDPR & NIS2, and BSI & ANSSI. Published NIST/OWASP/CISA/NCSC rules refresh every 24 hours in a background thread (`guidelines.py`) with automatic bundled fallbacks if upstream docs are unreachable.

### 4. Hashing, k-Anonymity & Slow KDFs (`hashing.py`, `hash_lookup.py`)
- Computes **13 fast hashes** including a pure-Python **RFC 1320 MD4** implementation (required for **NTLM** = `MD4(UTF-16LE)` since OpenSSL 3 dropped MD4 from default providers).
- **Have I Been Pwned k-anonymity:** Only the first 5 hex characters of the SHA-1 (or NTLM) digest are transmitted; suffix matching happens locally in memory.
- **Storage KDF demonstrations:** Computes sample `Argon2id`, `scrypt`, `PBKDF2-HMAC-SHA256` (600,000 iterations), and `bcrypt` hashes on demand in Analyse.

---

## 6. Performance, Fail-Fast Design & Anti-Hang Reliability

Because StablePass runs outbound network checks on a constrained single-worker Gunicorn container (`workers=1, threads=8`), preventing slow or stuck requests is critical:

1. **Mathematical Fail-Fast Feasibility Guard (`< 2 ms`):**
   - Before generating a single candidate or making any network call, `validate_generation_feasibility()` checks whether the requested length, character pool, and minimums can mathematically satisfy the selected compliance/entropy/guessing targets (e.g., `Numbers` length `8` + NIST/SOC 2 immediately returns `400 IncompatibleSettings` with exact reasons and refunds the rate limit).
   - The frontend mirrors this check live (`getGenerationConflicts`) and offers a 1-click **Auto-fix settings** button.
2. **Skipping Expensive KDFs During Hot Paths (`10x–50x` Speedup):**
   - `analyze_password(..., include_storage_hashes=False)` skips 600,000 PBKDF2 iterations + scrypt + Argon2id during candidate filtering in `generation.py` and by default on `/dev/generate` and `/dev/analyse`.
   - Measured response latency: `/dev/compliance` **`< 1 ms`**, `/dev/generate?lookup=false` **`~1.6 ms`**, `/dev/analyse` **`~3.4 ms`**, `/dev/check` (HIBP) **`~150 ms`**.
3. **Parallel Multi-Source Lookups with Host-Level Circuit Breaking:**
   - `iter_lookups()` fans out across up to `LOOKUP_WORKERS = 6` worker threads grouped by site, bounded by `REQUEST_TIMEOUT = 4s` (`3s` for HashDecryption).
   - If a host times out, returns HTTP 429, or is unreachable, `site_health` caches that status across remaining hashes and retry attempts so dead upstream sites are skipped immediately rather than re-blocking every attempt.
4. **Hard Wall-Clock Deadlines & Watchdogs (Zero Hung Threads):**
   - **Streaming UI (`responses.py`):** Background watchdog thread enforces **`MAX_STREAM_SECONDS = 45s`** total and **`STALL_TIMEOUT_SECONDS = 15s`** inactivity auto-abort, plus instant user-triggered cancellation via `POST /lookup-cancel` + `threading.Event`.
   - **Developer API (`dev.py`):** Hard **`15.0s`** wall-clock deadline passed into `iter_lookups(max_seconds=...)` and `generate_password_until_clear(max_attempts=4, max_seconds=15.0)`. Any checks still pending at the deadline cleanly mark as `timed out` and return immediately.
5. **Non-Blocking Concurrency Semaphores (`dev.py`):**
   - Outbound `/dev` network lookups are capped at **2 concurrent per IP** and **4 concurrent globally** via `_dev_lookup_slot()` (`try...finally` guaranteed release). This ensures at least 4 of Gunicorn's 8 threads always remain free for web visitors, `/healthz`, `/dev/analyse`, and `/dev/compliance`.

---

## 7. API Architecture, CORS, Security & Rate Limiting

StablePass separates two distinct trust boundaries cleanly:

### A. Interactive Browser Routes (`/process-stream`, `/processchecker-stream`, `/analyze-password-stream`)
- **CSRF Protection:** Constant-time token check (`secrets.compare_digest`) against per-session `X-CSRF-Token`.
- **Origin / Referer Enforcement:** Rejects cross-origin browser requests (`403 Forbidden`) using dynamic host matching (`ProxyFix` aware on Render/reverse proxies).
- **Token-Based Single-Flight Slot:** Each visitor gets 1 active lookup stream at a time. Clicking **Stop** triggers `/lookup-cancel`, which sets the cancel `Event` **and immediately frees the active concurrency token** so restarting right after Stop never causes a false rate-limit.

### B. Public Developer JSON API (`/dev/*` & `/dev/openapi.json`)
- **Zero-Auth Programmatic Access:** Open to `curl`, Python, Node.js, CI pipelines, and browsers (`Access-Control-Allow-Origin: *` + `OPTIONS` preflight).
- **OpenAPI 3.1.0 Spec (`/dev/openapi.json`):** Machine-readable schema dynamically populated with the active host URL so developers can import directly into Postman, Insomnia, or Swagger Editor.
- **Native Swagger-Style Explorer (`/dev`):** Reuses StablePass's own React/shadcn controls (`Slider`, `NumberStepper`, `LookupSettings`, `ComplianceBodyLogo`) for 100% option parity with the main UI, live **cURL / JavaScript / Python / YAML / URL** generators, and syntax-highlighted JSON output.
- **Sliding-Window Per-IP Rate Limits & Refunds:**

| Endpoint | Per-Minute Limit | Per-Hour Limit | Notes |
| :--- | :---: | :---: | :--- |
| `/dev/generate` | `12 / min` | `120 / hr` | Fast HIBP default; `lookup=false` for local (~2ms) |
| `/dev/check` | `20 / min` | `180 / hr` | `POST` JSON recommended; `GET` supported |
| `/dev/analyse` | `60 / min` | `600 / hr` | 100% local (~3ms); alias `/dev/analyze` |
| `/dev/compliance` | `120 / min` | `1200 / hr` | Cacheable (`public, max-age=300`) |
| `/dev/openapi.json` | `120 / min` | `1200 / hr` | Cacheable OpenAPI 3.1.0 spec |

- Validation errors (`400`) and concurrency saturation (`429 Busy`) **automatically refund** the rate-limit hit.
- **Payload Cap:** `MAX_CONTENT_LENGTH = 64 KB` prevents oversized JSON DoS payloads (returns clean `413 PayloadTooLarge` JSON).
- **Security Headers (`request_guard.py`):** Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `HttpOnly` + `SameSite=Lax` + `Secure` (on Render/HTTPS) cookies, and `Cache-Control: no-store` on all password responses.

### C. Shareable Configs (URL & Zero-Dependency YAML)
- `frontend/src/lib/generate-config.ts` implements lossless bidirectional serialization between `GenerateConfig` state, clean `/generate?...` query URLs, and human-readable commented YAML without pulling in a heavy third-party YAML library.

---

## 8. SEO, Structured Data & AI Search Discoverability

Because React SPAs can underperform on crawlers that don't execute JavaScript, StablePass implements lightweight **server-side head injection** in `stablepass/frontend.py`:

- **Per-Route SSR Meta:** Every canonical route (`/`, `/generate`, `/check`, `/analyse`, `/compliance`, `/understand`, `/quiz`, `/news`, `/dev`, `/about`) receives exact `<title>`, `<meta description>`, `<link rel="canonical">`, Open Graph, Twitter Card tags, and dynamic **`BreadcrumbList` JSON-LD** before the HTML leaves Flask.
- **Rich `@graph` JSON-LD (`frontend/index.html`):** Declares `WebSite`, `Organization` (with `512×512` logo + GitHub/Docker Hub `sameAs`), `WebApplication`, `ItemList` of `SiteNavigationElement`s (supporting Google Sitelinks), and `FAQPage`.
- **Crawler & AI Endpoints (`stablepass/routes/pages.py`):** Serves `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, `<noscript>` semantic HTML navigation, and **`/llms.txt`** (`llmstxt.org` format for AI search engines).

---

## 9. Containerization & CI/CD Release Pipeline

### Multi-Stage Dockerfile (`Dockerfile`)
1. **Stage 1 (`node:22-alpine`):** Runs `npm ci` and `npm run build` (`tsc -b && vite build`) to compile the TypeScript React bundle into `frontend/dist`.
2. **Stage 2 (`python:3.12-slim`):** Installs only the 5 Python packages from `requirements.txt`, copies backend source + compiled `frontend/dist`, and launches `gunicorn app:app --config gunicorn.conf.py`. No Node.js toolchain or `node_modules` ever ships in the final image.

### Automated Release Pipeline (`.github/workflows/docker-release.yml`)
Publishing a GitHub Release (e.g., `v2.3.0`) executes a strict ordered pipeline:
1. **Multi-Architecture Build (`linux/amd64`, `linux/arm64`)** via QEMU + Docker Buildx, pushing `secbysam/stablepass:<tag>` and `secbysam/stablepass:latest` with OCI image labels.
2. **Docker Hub Description Sync** *after* the image push succeeds (stripping shields.io badges automatically so Docker Hub stays clean and always matches the published image).
3. **Render Auto-Deploy Hook** triggers a zero-downtime pull & health-checked (`/healthz`) rollout on Render.

---

## 10. Local Development & Verification

### Prerequisites
- **Python 3.9+** (3.12 or 3.13 recommended)
- **Node.js 20+**

### Running Locally

```bash
# 1. Install Python dependencies
pip install -r requirements.txt

# 2. Build the React frontend
cd frontend
npm ci
npm run build
cd ..

# 3. Start the Flask server (serves both API and built SPA)
python app.py
# -> http://127.0.0.1:5000
```

For hot-reloading frontend development, run `npm run dev` inside `frontend/` alongside `python app.py`.

### Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `5000` | Port to bind (`0.0.0.0:$PORT` under Gunicorn). |
| `SECRET_KEY` | random hex | Flask session signing key (set a persistent random value in production). |
| `TRUST_PROXY` | unset | Set to `yes` behind a custom reverse proxy (enabled automatically when `RENDER` is set). |
| `SESSION_COOKIE_SECURE` | unset | Set to `yes` for HTTPS-only session cookies (enabled automatically on Render). |
| `SHOW_PERFORMANCE_NOTICE` | unset | Set to `yes` to show the one-time cold-start notice banner on on-demand hosting. |
