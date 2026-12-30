"""Shared StablePass settings and filesystem paths."""

from __future__ import annotations

import os

PACKAGE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(PACKAGE_DIR)
FRONTEND_DIST = os.path.join(PROJECT_ROOT, "frontend", "dist")
MAX_GENERATION_ATTEMPTS = 10
WEAK_PASSWORD_MESSAGE = (
    "StablePass tried 10 passwords with these settings and every one was found or reversed online. "
    "The complexity is very low and easily reversible. Increase the length and include uppercase letters, "
    "lowercase letters, numbers, and symbols."
)


def env_yes(name):
    return os.getenv(name, "").strip().lower() in ("yes",)
