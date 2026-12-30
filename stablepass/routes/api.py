"""Bootstrap and guideline JSON endpoints."""

from __future__ import annotations

from flask import jsonify

from ..breach_stats import get_breach_stats
from ..config import MAX_GENERATION_ATTEMPTS, env_yes
from ..guidelines import get_guidelines
from ..hash_lookup import HASH_TYPES, LOOKUP_SITE_OPTIONS
from ..news import get_news
from ..request_guard import ensure_csrf_token


def register(app):
    @app.route("/api/bootstrap")
    def bootstrap():
        return jsonify({
            "csrfToken": ensure_csrf_token(),
            "hashTypes": HASH_TYPES,
            "lookupSites": LOOKUP_SITE_OPTIONS,
            "showPerformanceNotice": env_yes("SHOW_PERFORMANCE_NOTICE"),
            "maxGenerationAttempts": MAX_GENERATION_ATTEMPTS,
            "guidelines": get_guidelines(),
        })

    @app.route("/api/guidelines")
    def guidelines_api():
        return jsonify(get_guidelines())

    @app.route("/api/breach-stats")
    def breach_stats_api():
        return jsonify(get_breach_stats())

    @app.route("/api/news")
    def news_api():
        return jsonify(get_news())
