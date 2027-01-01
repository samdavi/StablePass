"""Register StablePass page and API routes."""

from .analyze import register as register_analyze
from .api import register as register_api
from .check import register as register_check
from .dev import register as register_dev
from .game import register as register_game
from .generate import register as register_generate
from .lookup import register as register_lookup
from .pages import register as register_pages


def register_routes(app):
    register_api(app)
    register_game(app)
    register_generate(app)
    register_check(app)
    register_analyze(app)
    register_dev(app)
    register_lookup(app)
    register_pages(app)
