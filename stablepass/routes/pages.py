"""SPA page and health routes."""

from __future__ import annotations

from flask import jsonify, redirect

from ..frontend import frontend_ready, serve_frontend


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
