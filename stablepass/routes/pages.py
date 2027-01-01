"""SPA page, SEO, and health routes."""

from __future__ import annotations

from flask import Response, jsonify, redirect

from ..frontend import SITE_ORIGIN, frontend_ready, serve_frontend

SITEMAP_ENTRIES = (
    ("/", "weekly", "1.0"),
    ("/generate", "weekly", "0.95"),
    ("/check", "weekly", "0.9"),
    ("/analyse", "weekly", "0.9"),
    ("/compliance", "monthly", "0.9"),
    ("/quiz", "weekly", "0.85"),
    ("/understand", "monthly", "0.85"),
    ("/news", "daily", "0.8"),
    ("/dev", "monthly", "0.85"),
    ("/about", "monthly", "0.6"),
)

LLMS_TXT = f"""# StablePass

> Free, open-source rainbow-table-safe password generator, leaked-password checker, 48-check password strength analyser, industry compliance reference, and interactive password security quiz.

StablePass never stores, logs, or tracks user passwords. Strength analysis runs locally, Have I Been Pwned checks use k-anonymity (5-character SHA-1 hash prefix), and optional public hash-lookup checks query cryptographic hashes to verify a password is not reversed in public rainbow tables.

## Core Tools
- [Generate Password]({SITE_ORIGIN}/generate): Generate random, memorable, or pronounceable passwords automatically verified against Have I Been Pwned and public rainbow-table hash lookup sources, with one-click presets for all 12 industry compliance standards (NIST SP 800-63B-4, OWASP, CISA, UK NCSC, PCI DSS v4.0.1, ISO/IEC 27001, SOC 2, HIPAA, UK Cyber Essentials, CIS Controls v8.1, GDPR/NIS2, and BSI/ANSSI).
- [Check Leaked Passwords]({SITE_ORIGIN}/check): Check whether a password appears in public data breaches or reverse-hash tables across Have I Been Pwned, Weakpass, Gromweb, HashDecryption, CrackCrypt, and NTLM.pw.
- [Analyse Password Strength]({SITE_ORIGIN}/analyse): Inspect passwords locally across 7 weakness pillars (48 pattern checks), all 12 industry compliance standards, entropy, and estimated online/offline cracking times.
- [Developer JSON API]({SITE_ORIGIN}/dev): Free public JSON REST endpoints (`/dev/generate`, `/dev/check`, `/dev/analyse`, `/dev/compliance`) with interactive playground and cURL/JS/Python examples.

## Guides & Education
- [Password Compliance Standards]({SITE_ORIGIN}/compliance): Side-by-side comparison and detailed requirements for 12 major frameworks — NIST SP 800-63B-4, OWASP Authentication Cheat Sheet & ASVS 5.0, CISA, UK NCSC, PCI DSS v4.0.1, ISO/IEC 27001:2022, SOC 2, HIPAA, UK Cyber Essentials, CIS Controls v8.1, EU/UK GDPR & NIS2, and BSI/ANSSI — plus StablePass's 7 local weakness pillars.
- [Crack the Vault Quiz]({SITE_ORIGIN}/quiz): Free 7-stage interactive password security quiz teaching password hashing, SQL injection hash leaks, rainbow tables, and credential stuffing, awarding a downloadable PDF certificate.
- [Understand Password Security]({SITE_ORIGIN}/understand): Beginner-friendly guide explaining password hashing, rainbow tables, dictionary attacks, credential stuffing, and phishing.
- [Live Data Breach News]({SITE_ORIGIN}/news): Live Have I Been Pwned breach totals and recent cybersecurity headlines.

## Project & Source
- [About & Contact]({SITE_ORIGIN}/about): Project background, privacy architecture, feedback, and issue reporting.
- [GitHub Repository](https://github.com/samdavi/StablePass): Full open-source codebase.
- [Docker Hub Image](https://hub.docker.com/r/secbysam/stablepass): Self-hostable Docker image (`secbysam/stablepass`).
"""


def register(app):
    def serve_spa(path="", status=200):
        if frontend_ready():
            return serve_frontend(path, status=status)
        return (
            jsonify(
                {
                    "error": "FrontendNotBuilt",
                    "message": "Frontend bundle not found. Run `npm run build` in `frontend/` first.",
                }
            ),
            503,
        )

    @app.route("/robots.txt")
    def robots_txt():
        body = (
            "User-agent: *\n"
            "Allow: /\n"
            "Disallow: /api/\n"
            "Disallow: /process\n"
            "Disallow: /check-password\n"
            "Disallow: /analyze-password\n"
            "Disallow: /dev/generate\n"
            "Disallow: /dev/check\n"
            "Disallow: /dev/analyse\n"
            "Disallow: /dev/analyze\n"
            f"\nSitemap: {SITE_ORIGIN}/sitemap.xml\n"
        )
        return Response(body, mimetype="text/plain; charset=utf-8")

    @app.route("/sitemap.xml")
    def sitemap_xml():
        items = "\n".join(
            f"  <url><loc>{SITE_ORIGIN}{path}</loc><changefreq>{freq}</changefreq><priority>{priority}</priority></url>"
            for path, freq, priority in SITEMAP_ENTRIES
        )
        xml = (
            '<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            f"{items}\n"
            "</urlset>\n"
        )
        return Response(xml, mimetype="application/xml; charset=utf-8")

    @app.route("/llms.txt")
    def llms_txt():
        return Response(LLMS_TXT, mimetype="text/plain; charset=utf-8")

    @app.route("/healthz")
    def healthz():
        ready = frontend_ready()
        return jsonify({"ok": ready, "frontend": ready}), (200 if ready else 503)

    @app.route("/")
    def home():
        return serve_spa()

    @app.route("/generate")
    def generate_page():
        return serve_spa()

    @app.route("/check")
    def checker():
        return serve_spa()

    @app.route("/analyse")
    def analyse_page():
        return serve_spa()

    @app.route("/analyze")
    def analyze_page():
        return redirect("/analyse", code=302)

    @app.route("/compliance")
    def compliance_page():
        return serve_spa()

    @app.route("/understand")
    def understand_page():
        return serve_spa()

    @app.route("/quiz")
    def quiz_page():
        return serve_spa()

    @app.route("/play")
    def play_page():
        return redirect("/quiz", code=302)

    @app.route("/news")
    def news_page():
        return serve_spa()

    @app.route("/dev")
    def dev_page():
        return serve_spa()

    @app.route("/about")
    def about():
        return serve_spa()

    @app.route("/contact")
    def contact():
        return redirect("/about#contact", code=301)

    @app.route("/<path:path>")
    def frontend_assets(path):
        return serve_spa(path)

    @app.errorhandler(404)
    def page_not_found(e):
        return serve_spa(status=404)
