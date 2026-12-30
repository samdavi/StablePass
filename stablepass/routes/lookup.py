"""Lookup cancellation."""

from __future__ import annotations

from flask import request

from ..request_guard import cancel_lookup


def register(app):
    @app.route("/lookup-cancel", methods=["POST"])
    def lookup_cancel_route():
        lookup_id = (request.form.get("lookupId") or "").strip()
        client_ip = request.remote_addr or "unknown"
        if lookup_id:
            cancel_lookup(lookup_id, client_ip)
        return ("", 204)
