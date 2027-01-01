"""Serve the built React app from frontend/dist."""

from __future__ import annotations

import html as html_lib
import json
import os
import re

from flask import Response, request, send_from_directory

from .config import FRONTEND_DIST, MAX_GENERATION_ATTEMPTS, env_yes
from .guidelines import get_guidelines
from .hash_lookup import HASH_TYPES, LOOKUP_SITE_OPTIONS
from .request_guard import ensure_csrf_token

ASSET_CACHE = "public, max-age=31536000, immutable"
HTML_CACHE = "no-store, no-cache, must-revalidate, max-age=0"
SITE_ORIGIN = "https://stablepass.com"

ROUTE_META = {
    "/": (
        "StablePass — Rainbow-Table-Safe Password Generator, Leak Checker & Analyser",
        "Generate strong, rainbow-table-safe passwords checked against Have I Been Pwned and public hash-lookup sources, check leaked passwords, analyse strength across 48 checks, and learn password security.",
    ),
    "/generate": (
        "Generate a Secure Password — StablePass",
        "Create random, memorable, or pronounceable passwords automatically verified against Have I Been Pwned and public rainbow-table hash lookup sources.",
    ),
    "/check": (
        "Check Leaked & Cracked Passwords — StablePass",
        "Check whether a password appears in public data breaches or reverse-hash rainbow tables across Have I Been Pwned, Weakpass, Gromweb, and more.",
    ),
    "/analyse": (
        "Password Strength Analyser (48 Checks) — StablePass",
        "Analyse password strength locally against 7 pillars of weakness patterns, NIST SP 800-63B-4, OWASP, CISA, and NCSC guidelines, plus estimated attacker cracking times.",
    ),
    "/compliance": (
        "Password Compliance Standards (NIST, OWASP, PCI DSS, ISO 27001, SOC 2) — StablePass",
        "Compare password requirements across NIST SP 800-63B-4, OWASP, CISA, UK NCSC, PCI DSS v4.0.1, ISO 27001, SOC 2, HIPAA, Cyber Essentials, CIS Controls, GDPR/NIS2, and StablePass's 7 local pattern pillars.",
    ),
    "/understand": (
        "Understand Password Hashing, Salts & Attacks — StablePass",
        "A clear beginner-friendly guide to password hashing, rainbow tables, dictionary attacks, credential stuffing, phishing, and NIST/OWASP password guidance.",
    ),
    "/quiz": (
        "Crack the Vault — Interactive Password Security Quiz | StablePass",
        "Learn how password hashing, SQL injection hash leaks, rainbow tables, and credential stuffing work in a free 7-stage interactive quiz with a downloadable PDF certificate.",
    ),
    "/news": (
        "Live Data Breach & Password Leak News — StablePass",
        "Track live Have I Been Pwned breach figures and the latest cybersecurity data-breach headlines in one place.",
    ),
    "/dev": (
        "Developer JSON API (/dev) — StablePass",
        "Free JSON REST API for rainbow-table-safe password generation (/dev/generate), breach checking (/dev/check), 48-check strength analysis (/dev/analyse), and 12 compliance standards (/dev/compliance).",
    ),
    "/about": (
        "About & Contact — StablePass",
        "Learn how StablePass works, the research behind it, how it protects your privacy, and how to send feedback or report an issue.",
    ),
}

ROUTE_BREADCRUMBS = {
    "/generate": "Generate Password",
    "/check": "Check Password",
    "/analyse": "Analyse Password",
    "/compliance": "Compliance Standards",
    "/understand": "Understand Passwords",
    "/quiz": "Crack the Vault Quiz",
    "/news": "Breach News",
    "/dev": "Developer API",
    "/about": "About & Contact",
}


def frontend_ready():
    return os.path.isfile(os.path.join(FRONTEND_DIST, "index.html"))


def _bootstrap_payload():
    return {
        "csrfToken": ensure_csrf_token(),
        "hashTypes": HASH_TYPES,
        "lookupSites": LOOKUP_SITE_OPTIONS,
        "showPerformanceNotice": env_yes("SHOW_PERFORMANCE_NOTICE"),
        "maxGenerationAttempts": MAX_GENERATION_ATTEMPTS,
        "guidelines": get_guidelines(),
    }


def _inject_route_meta(html_text: str) -> str:
    req_path = (request.path or "/").rstrip("/") or "/"
    if req_path not in ROUTE_META:
        return html_text
    title, description = ROUTE_META[req_path]
    canonical = f"{SITE_ORIGIN}{req_path}"
    safe_title = html_lib.escape(title, quote=True)
    safe_desc = html_lib.escape(description, quote=True)
    safe_canonical = html_lib.escape(canonical, quote=True)

    html_text = re.sub(r"<title>.*?</title>", lambda _: f"<title>{safe_title}</title>", html_text, count=1, flags=re.S)
    html_text = re.sub(
        r'<meta\s+name="description"\s+content="[^"]*"\s*/?>',
        lambda _: f'<meta name="description" content="{safe_desc}" />',
        html_text,
        count=1,
        flags=re.S,
    )
    html_text = re.sub(
        r'<link\s+rel="canonical"\s+href="[^"]*"\s*/?>',
        lambda _: f'<link rel="canonical" href="{safe_canonical}" />',
        html_text,
        count=1,
        flags=re.S,
    )
    html_text = re.sub(
        r'<meta\s+property="og:title"\s+content="[^"]*"\s*/?>',
        lambda _: f'<meta property="og:title" content="{safe_title}" />',
        html_text,
        count=1,
        flags=re.S,
    )
    html_text = re.sub(
        r'<meta\s+property="og:description"\s+content="[^"]*"\s*/?>',
        lambda _: f'<meta property="og:description" content="{safe_desc}" />',
        html_text,
        count=1,
        flags=re.S,
    )
    html_text = re.sub(
        r'<meta\s+property="og:url"\s+content="[^"]*"\s*/?>',
        lambda _: f'<meta property="og:url" content="{safe_canonical}" />',
        html_text,
        count=1,
        flags=re.S,
    )
    html_text = re.sub(
        r'<meta\s+name="twitter:title"\s+content="[^"]*"\s*/?>',
        lambda _: f'<meta name="twitter:title" content="{safe_title}" />',
        html_text,
        count=1,
        flags=re.S,
    )
    html_text = re.sub(
        r'<meta\s+name="twitter:description"\s+content="[^"]*"\s*/?>',
        lambda _: f'<meta name="twitter:description" content="{safe_desc}" />',
        html_text,
        count=1,
        flags=re.S,
    )
    crumb_label = ROUTE_BREADCRUMBS.get(req_path)
    if crumb_label and "</head>" in html_text:
        breadcrumb_ld = json.dumps(
            {
                "@context": "https://schema.org",
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {
                        "@type": "ListItem",
                        "position": 1,
                        "name": "Home",
                        "item": f"{SITE_ORIGIN}/",
                    },
                    {
                        "@type": "ListItem",
                        "position": 2,
                        "name": crumb_label,
                        "item": canonical,
                    },
                ],
            },
            separators=(",", ":"),
        ).replace("<", "\\u003c")
        html_text = html_text.replace(
            "</head>",
            f'    <script type="application/ld+json">{breadcrumb_ld}</script>\n  </head>',
            1,
        )
    return html_text


def _serve_index(status=200):
    index_path = os.path.join(FRONTEND_DIST, "index.html")
    with open(index_path, encoding="utf-8") as handle:
        html = handle.read()
    html = _inject_route_meta(html)
    payload = json.dumps(_bootstrap_payload(), separators=(",", ":")).replace("<", "\\u003c")
    snippet = f"<script>window.__STABLEPASS_BOOTSTRAP__={payload}</script>"
    if "</head>" in html:
        html = html.replace("</head>", f"    {snippet}\n  </head>", 1)
    else:
        html = snippet + html
    response = Response(html, status=status, mimetype="text/html")
    response.headers["Cache-Control"] = HTML_CACHE
    response.headers["Pragma"] = "no-cache"
    return response


def serve_frontend(path="", status=200):
    if path:
        candidate = os.path.abspath(os.path.join(FRONTEND_DIST, path))
        if candidate.startswith(os.path.abspath(FRONTEND_DIST)) and os.path.isfile(candidate):
            response = send_from_directory(FRONTEND_DIST, path)
            if path.replace("\\", "/").startswith("assets/"):
                response.headers["Cache-Control"] = ASSET_CACHE
            else:
                response.headers["Cache-Control"] = "no-cache"
            return response
    return _serve_index(status=status)
