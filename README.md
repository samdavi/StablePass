<p align="center">
  <img src="https://raw.githubusercontent.com/samdavi/StablePass/main/assets/stablepass-logo.png" alt="StablePass Logo" width="96" height="96" />
</p>

<h1 align="center">StablePass</h1>

<p align="center">
  <a href="https://stablepass.com"><img src="https://img.shields.io/badge/website-stablepass.com-0f766e" alt="Website" /></a>
  <a href="https://hub.docker.com/r/secbysam/stablepass"><img src="https://img.shields.io/docker/pulls/secbysam/stablepass" alt="Docker pulls" /></a>
  <a href="https://hub.docker.com/r/secbysam/stablepass"><img src="https://img.shields.io/docker/image-size/secbysam/stablepass/latest" alt="Docker image size" /></a>
</p>

**StablePass** is a free, open-source password security toolkit designed to generate, check, and analyse passwords engineered to withstand modern cyberattacks.

Unlike standard generators, every password created by StablePass is automatically checked against public leak and hash-lookup sources, including **Have I Been Pwned**, **Weakpass**, **Gromweb**, **HashDecryption**, **CrackCrypt**, and **NTLM.PW**. If a generated password’s hash is found (meaning it can be reversed to plaintext or is already known from breaches), StablePass discards it and generates a new one. Sites that time out, rate-limit, or are unavailable are skipped.

> 👨‍💻 **For Developers & Technical Reviewers:** Looking for the full system architecture, tech stack decisions, security engineering, fail-fast optimizations, API design, and CI/CD deep dive? Read **[`README_DEV.md`](README_DEV.md)**.

![StablePass Home](https://raw.githubusercontent.com/samdavi/StablePass/main/assets/Home-screenshot.png)

### 📸 Screenshots

| Generate Password | Check Password |
| :---: | :---: |
| ![Generate Password](https://raw.githubusercontent.com/samdavi/StablePass/main/assets/Generate-Password-screenshot.png) | ![Check Password](https://raw.githubusercontent.com/samdavi/StablePass/main/assets/Check-Password-screenshot.png) |

| Analyse Password | Understand Passwords |
| :---: | :---: |
| ![Analyse Password](https://raw.githubusercontent.com/samdavi/StablePass/main/assets/Analyse-Password-screenshot.png) | ![Understand Passwords](https://raw.githubusercontent.com/samdavi/StablePass/main/assets/Understand-Passwords-screenshot.png) |

| Interactive Quiz (Crack the Vault) | Live Breach News |
| :---: | :---: |
| ![Interactive Quiz](https://raw.githubusercontent.com/samdavi/StablePass/main/assets/Quiz-screenshot.png) | ![Live Breach News](https://raw.githubusercontent.com/samdavi/StablePass/main/assets/News-screenshot.png) |

---

## 🛡️ How StablePass Protects You

1. **Password Generation**  
   Users customize password properties such as length and character mix.

2. **Hashing & Verification**  
   The candidate password is hashed and checked against the selected hash types. You can search common website hash types, every hash type, or only specific types. The status pane shows each site in real time, including pass, fail, skip, password changes, and reversed hashes.

3. **Secure Delivery**  
   Only passwords that return **zero matches** (uncrackable via rainbow tables) are delivered to the user.

This approach ensures passwords are not just mathematically complex, but also resilient against **precomputed hash attacks**.

---

## ✨ Features

- **Rainbow-Table & Breach Resistance** – Automatically verifies every generated password against **Have I Been Pwned** (k-anonymity) and 5 direct reverse-hash lookup sources before showing it to you
- **Password Generation Settings, Shareable Links & YAML Configs** – Choose **Maximum Compliance** (20-char random), **Balanced & Memorable** (unrelated random word passphrase), **Just Secure Enough** (12-char legacy baseline), **12 one-click single-standard presets**, or **Custom** (**Super Secure**, **Memorable**, or **Pronounceable** with length, per-type minimums, separators, and ambiguous-character filtering), each with live estimated attacker crack times, instant impossible-setting **fast-fail** checks, live candidate rejection streaming, plus **Copy link**, **Copy YAML**, and **Paste YAML** for sharing policies across teams
- **All 12 Industry Compliance Standards (`/compliance`)** – Native Pass/Fail checks in Analyse, one-click presets in Generate, and a dedicated reference page with official framework logos and a floating Table of Contents covering **NIST SP 800-63B-4**, **OWASP Auth & ASVS 5.0**, **CISA**, **UK NCSC**, **PCI DSS v4.0.1**, **ISO/IEC 27001:2022**, **SOC 2**, **HIPAA**, **UK Cyber Essentials**, **CIS Controls v8.1**, **EU/UK GDPR & NIS2**, and **BSI & ANSSI**
- **7-Pillar Local Password Analyser** – Runs 48 local checks in milliseconds (policy masks, 2D/numpad/non-QWERTY keyboard walks, cracking-rule mutations & ROT13/shift ciphers, seasonal/calendar clichés, personal categories, Shannon entropy, compressibility, and n-gram scoring) with a **0–100 score**, **Playful Roast** taglines, celebratory confetti on `85+`, clear **PASS / FAIL** dropdowns, and collapsible **Technical Metadata**
- **Developer JSON API & OpenAPI 3.1 Explorer (`/dev`)** – Free, zero-storage REST API (`/dev/generate`, `/dev/check`, `/dev/analyse`, `/dev/compliance`, and `/dev/openapi.json`) with a native Swagger-style interactive explorer, live cURL/JavaScript/Python/YAML/URL builders, CORS, rate limiting, and hard timeout/concurrency protections
- **Interactive Security Quiz ("Crack the Vault")** – 7-stage beginner-friendly hands-on quiz covering login hashing, drag-and-drop storage order, SQL injection hash leaks, live rainbow-table cracking, password-reuse credential stuffing, 12 real-world hacker traps, and a final boss battle with a direct **PDF Certificate of Completion**
- **Branded PDF & Text Reports** – Export any generated, checked, or analysed password as a clean, styled **PDF Security Report** (100% client-side) or `.txt` file
- **Privacy First & Responsive** – Passwords are masked by default, never stored on the server, every page supports instant **Stop** with a backend watchdog and rate-limit notifications, and all pages are responsive across mobile, tablet, and desktop
- **Free & Open Source** – Completely free to use and self-host via Docker

---

## 🌐 Access StablePass

The interface uses a modern Generate and Check flow with Fast and Complete lookup modes. Fast stops at the first leak. Complete checks every selected source and still treats any confirmed match as unsafe.

The primary and easiest way to use the tool is via our official website:

👉 **https://stablepass.com**

---

## 🐳 Self-Host (Docker)

If you prefer to run your own instance for privacy or offline use, you can deploy StablePass via Docker. This ensures all dependencies are correctly configured without polluting your local environment.

The published image is on Docker Hub:

👉 **https://hub.docker.com/r/secbysam/stablepass**

### 1. Pull the Image

```bash
docker pull secbysam/stablepass:latest
```

You can also pull a specific release tag, for example `secbysam/stablepass:v2.3.0`.

### 2. Run the Container

```bash
docker run -d \
  --name stablepass \
  --restart unless-stopped \
  -p 8080:5000 \
  -e SECRET_KEY=replace-with-a-long-random-value \
  secbysam/stablepass:latest
```

If the image is not already on the machine, Docker pulls `secbysam/stablepass:latest` from Docker Hub before starting the container.

### 3. Access the Application

Open your browser and navigate to:

```
http://localhost:8080
```

> If deploying on a remote server, replace `localhost` with your server’s IP address.

The container listens on the `PORT` environment variable when it is set, and on port `5000` otherwise.

---

## 🛠️ Technical Notes & Dependencies

StablePass no longer depends on Search That Hash. Lookups are performed directly against currently available public sources:

- **Have I Been Pwned** – checks whether the password appears in leaked password data, using k-anonymity so the full SHA-1 or NTLM hash is not sent
- **Weakpass** – searches MD5, SHA-1, SHA-256, SHA-512, and NTLM hashes
- **Gromweb** – searches MD5 and SHA-1 hashes
- **HashDecryption** – searches MD5, SHA-256, and MD4 hashes when the site responds
- **CrackCrypt** – searches MD5, SHA-1, SHA-256, SHA-512, and NTLM hashes
- **NTLM.PW** – searches MD5, SHA-256, and NTLM hashes
- Timeouts, rate limits, and unavailable sites are skipped and shown in the status pane

If every lookup site is unavailable, StablePass reports a lookup failure instead of treating the password as safe.

Generation stops after 10 leaked or reversed candidates and asks for stronger settings (and fast-fails immediately if requested length/character types mathematically cannot satisfy selected compliance targets). Interactive web lookup routes enforce same-origin checks, CSRF tokens, and single-flight per-IP limits; the public `/dev/*` JSON API enforces per-IP rate limits, concurrency caps, a 64 KB payload ceiling, and a 15-second lookup deadline. On Render this uses platform proxy headers automatically; behind your own reverse proxy, set `TRUST_PROXY=yes`. Set `SECRET_KEY` if you want page sessions to survive a restart.

For a full technical breakdown of the architecture, libraries, security trade-offs, and performance design, see **[`README_DEV.md`](README_DEV.md)**.

---

## 📦 Manual Installation (Python)

If you prefer to run without Docker, use **Python 3.9 or newer** and **Node.js 20 or newer**.

### 1. Clone the Repository

```bash
git clone https://github.com/samdavi/StablePass.git
cd StablePass
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
cd frontend
npm ci
npm run build
cd ..
```

### 3. Run the Application

```bash
python app.py
```

The local server listens on `http://127.0.0.1:5000`. If `PORT` is set, StablePass binds to that port instead.

---

## ☁️ Render

StablePass is set up to deploy on Render as a Docker web service.

1. Create a new **Web Service** from this repository.
2. Set **Language** to **Docker**. Render will build the `Dockerfile`, which compiles the React app and starts Gunicorn.
3. Leave the start command empty so Render uses the Dockerfile `CMD`.
4. Set the health check path to `/healthz`.
5. Add a long random `SECRET_KEY`. `render.yaml` can generate this automatically if you deploy with a Blueprint.

Render sets `PORT` and `RENDER` automatically. StablePass binds to `0.0.0.0:$PORT`, trusts Render’s proxy headers, and marks the session cookie as Secure. Live Generate, Check, and Analyse streams need a worker timeout above 30 seconds; the included Gunicorn config uses 300 seconds.

A native Python Render service is not enough on its own, because that runtime does not build the React frontend. Use Docker, or build `frontend/dist` in a custom build command that has Node.js available.

---

## 📖 Origin & Research

StablePass was originally made as part of a dissertation project focused on generating passwords that stay resilient even if a site's database is breached.

- **User research that shaped the tool (n = 37 survey):**
  - **89.2%** reused passwords across multiple services.
  - **86.5%** had never checked if their credentials were leaked online → directly led to building the **Check** page.
  - **51.4%** had never used a password manager and **51.4%** had never randomly generated a password → motivated password-manager guidance plus Save/Print options.
  - **41.7%** had already experienced an unauthorised account login.
- **Closing the gaps:** Benchmarking 5 major password generators (1Password, LastPass, Norton, NordPass, PasswordGenerator.net) showed none checked generated hashes against public rainbow tables, exposed hash breakdowns, or allowed minimum counts per character type.
- **Evolution:** Checking passwords against leaked breach databases (beyond rainbow tables) was originally listed under *Further Work*. The current rewrite delivers that via **Have I Been Pwned** k-anonymity alongside 5 direct hash-lookup sources, replacing the original Bootstrap/jQuery/Search-That-Hash prototype.

---

## 🙏 Acknowledgments

- **Have I Been Pwned**, **Weakpass**, **Gromweb**, **HashDecryption**, **CrackCrypt**, and **NTLM.PW** – public sources used to check whether a password or hash is already known
- Inspired by best practices from cybersecurity experts on password generation and storage  

---

## 🤝 Contributing

Contributions are welcome!  
Feel free to fork this repository, submit pull requests, or open issues to help improve StablePass.
