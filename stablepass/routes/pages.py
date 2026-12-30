"""HTML and SPA page routes."""

from __future__ import annotations

from flask import jsonify, redirect, render_template

from ..config import env_yes
from ..frontend import frontend_ready, serve_frontend
from ..hash_lookup import HASH_TYPES


def register(app):
    def spa_or_template(template_name=None, **context):
        if frontend_ready():
            return serve_frontend()
        if template_name:
            return render_template(template_name, **context)
        return render_template("404.html"), 404

    @app.route("/healthz")
    def healthz():
        ready = frontend_ready()
        return jsonify({"ok": ready, "frontend": ready}), (200 if ready else 503)

    @app.route("/")
    def home():
        return spa_or_template(
            "home.html",
            show_performance_notice=env_yes("SHOW_PERFORMANCE_NOTICE"),
            hash_types=HASH_TYPES,
        )

    @app.route("/generate")
    def generate_page():
        return spa_or_template(
            "home.html",
            show_performance_notice=env_yes("SHOW_PERFORMANCE_NOTICE"),
            hash_types=HASH_TYPES,
        )

    @app.route("/check")
    def Checker():
        return spa_or_template("PasswordCheck.html", hash_types=HASH_TYPES)

    @app.route("/analyse")
    def analyse_page():
        return spa_or_template()

    @app.route("/analyze")
    def analyze_page():
        return redirect("/analyse", code=302)

    @app.route("/understand")
    def understand_page():
        return spa_or_template()

    @app.route("/news")
    def news_page():
        return spa_or_template()

    @app.route("/about")
    def about():
        return spa_or_template("About.html")

    @app.route("/contact")
    def contact():
        return spa_or_template("Contact.html")

    @app.route("/<path:path>")
    def frontend_assets(path):
        if frontend_ready():
            return serve_frontend(path)
        return page_not_found(None)

    @app.errorhandler(404)
    def page_not_found(e):
        if frontend_ready():
            return serve_frontend(status=404)
        return render_template("404.html"), 404
