"""Serve the built React app from frontend/dist."""

from __future__ import annotations

import json
import os

from flask import Response, send_from_directory

from .config import FRONTEND_DIST, MAX_GENERATION_ATTEMPTS, env_yes
from .guidelines import get_guidelines
from .hash_lookup import HASH_TYPES, LOOKUP_SITE_OPTIONS
from .request_guard import ensure_csrf_token

ASSET_CACHE = "public, max-age=31536000, immutable"
HTML_CACHE = "no-store, no-cache, must-revalidate, max-age=0"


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


def _serve_index(status=200):
    index_path = os.path.join(FRONTEND_DIST, "index.html")
    with open(index_path, encoding="utf-8") as handle:
        html = handle.read()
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
