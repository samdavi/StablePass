"""Analyze page API. Local only: no rainbow-table lookups."""

from __future__ import annotations

from flask import jsonify, request

from ..guidelines import get_guidelines
from ..password_analysis import analyze_password, iter_analyze_password
from ..responses import ndjson_line, stream_response


def _analyze_inputs():
    password = str(request.form.get("password", ""))
    salt = str(request.form.get("salt", ""))
    pepper = str(request.form.get("pepper", ""))
    return password, salt, pepper


def _analyze_error(exc):
    if str(exc) == "too_long":
        return {"error": "PasswordTooLong", "message": "Use a password, salt, and pepper of 256 characters or fewer."}
    return {"error": "NoPasswordEntered"}


def register(app):
    @app.route("/analyze-password", methods=["POST"])
    def analyze_password_route():
        password, salt, pepper = _analyze_inputs()
        if not password:
            return jsonify({"error": "NoPasswordEntered"})
        try:
            payload = analyze_password(password, salt=salt, pepper=pepper, guidelines=get_guidelines())
        except ValueError as exc:
            return jsonify(_analyze_error(exc))
        payload["event"] = "complete"
        return jsonify(payload)

    @app.route("/analyze-password-stream", methods=["POST"])
    def analyze_password_stream():
        password, salt, pepper = _analyze_inputs()

        def analyze_stream():
            if not password:
                yield ndjson_line({"event": "error", "error": "NoPasswordEntered"})
                return
            try:
                for payload in iter_analyze_password(password, salt=salt, pepper=pepper, guidelines=get_guidelines()):
                    yield ndjson_line(payload)
            except ValueError as exc:
                error = _analyze_error(exc)
                error["event"] = "error"
                yield ndjson_line(error)

        return stream_response(analyze_stream())
