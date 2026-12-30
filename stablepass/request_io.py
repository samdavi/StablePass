"""Read lookup settings and identifiers from the current Flask request."""

from __future__ import annotations

import secrets

from flask import request

from .hash_lookup import resolve_hash_selection, resolve_site_selection


def selected_hash_types_from_request():
    mode = request.form.get("hashScope", "common")
    requested = request.form.getlist("hashTypes[]")
    return mode, resolve_hash_selection(mode, requested)


def selected_lookup_sites_from_request():
    if "lookupSites[]" not in request.form and "lookupSites" not in request.form:
        return resolve_site_selection(None)
    requested = request.form.getlist("lookupSites[]") or request.form.getlist("lookupSites")
    return resolve_site_selection(requested)


def lookup_mode_from_request():
    mode = (request.form.get("lookupMode") or "strict").strip().lower()
    return "complete" if mode == "complete" else "strict"


def stop_on_match_for_mode(lookup_mode):
    return lookup_mode != "complete"


def lookup_id_from_request():
    lookup_id = (request.form.get("lookupId") or "").strip()
    if lookup_id and len(lookup_id) <= 80:
        return lookup_id
    return secrets.token_urlsafe(16)
