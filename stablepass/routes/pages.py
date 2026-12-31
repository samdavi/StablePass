"""SPA page, SEO, and health routes."""

from __future__ import annotations

from flask import Response, jsonify, redirect

from ..frontend import SITE_ORIGIN, frontend_ready, serve_frontend

SITEMAP_ENTRIES = (
    ("/", "weekly", "1.0"),
    ("/generate", "weekly", "0.95"),
    ("/check", "weekly", "0.9"),
    ("/analyse", "weekly", "0.9"),
    ("/quiz", "weekly", "0.85"),
    ("/understand", "monthly", "0.85"),
    ("/news", "daily", "0.8"),
    ("/about", "monthly", "0.6"),
    ("/contact", "monthly", "0.5"),
)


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

    @app.route("/about")
    def about():
        return serve_spa()

    @app.route("/contact")
    def contact():
        return serve_spa()

    @app.route("/<path:path>")
    def frontend_assets(path):
        return serve_spa(path)

    @app.errorhandler(404)
    def page_not_found(e):
        return serve_spa(status=404)
