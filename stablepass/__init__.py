"""StablePass Flask application factory."""

from __future__ import annotations

from flask import Flask

from .guidelines import start_guidelines_refresh
from .request_guard import configure_app
from .routes import register_routes


def create_app():
    app = Flask(
        __name__,
        template_folder="../templates",
        static_folder=None,
    )
    configure_app(app)
    register_routes(app)
    start_guidelines_refresh()
    return app
