"""Password check routes, including the live lookup stream."""

from __future__ import annotations

from flask import jsonify, request

from ..guidelines import get_guidelines
from ..hash_lookup import HASH_LABELS, lookup_hashes, planned_checks, raise_if_cancelled
from ..hashing import compute_hashes
from ..password_analysis import analyze_password
from ..request_io import (
    lookup_mode_from_request,
    selected_hash_types_from_request,
    selected_lookup_sites_from_request,
    stop_on_match_for_mode,
)
from ..responses import build_json_response, cancellable_stream, iter_site_lookups, ndjson_line, stream_response


def register(app):
    @app.route("/processchecker", methods=["POST"])
    def processchecker():
        Password = str(request.form["passwordcheckerinput"])

        if Password:
            hash_scope, selected_hash_ids = selected_hash_types_from_request()
            selected_site_ids = selected_lookup_sites_from_request()
            lookup_mode = lookup_mode_from_request()
            if not selected_hash_ids:
                return jsonify({"error": "NoHashTypes"})
            if not selected_site_ids:
                return jsonify({"error": "NoLookupSites"})
            lookup = lookup_hashes(
                compute_hashes(Password),
                selected_hash_ids,
                stop_on_match=stop_on_match_for_mode(lookup_mode),
                selected_site_ids=selected_site_ids,
            )
            if lookup["outcome"] == "error":
                return jsonify({"error": "LookupFailed"})
            status = "Cracked" if lookup["outcome"] == "found" else "NotCracked"
            payload = build_json_response(
                Password,
                status=status,
                lookup=lookup,
                hash_scope=hash_scope,
                selected_hash_types=selected_hash_ids,
            )
            payload["lookupMode"] = lookup_mode
            try:
                payload["analysis"] = analyze_password(Password, guidelines=get_guidelines())
            except ValueError:
                pass
            return jsonify(payload)
        return jsonify({"error": "NoPasswordEntered"})

    @app.route("/processchecker-stream", methods=["POST"])
    def processchecker_stream():
        Password = str(request.form.get("passwordcheckerinput", ""))

        hash_scope, selected_hash_ids = selected_hash_types_from_request()
        selected_site_ids = selected_lookup_sites_from_request()
        lookup_mode = lookup_mode_from_request()
        stop_on_match = stop_on_match_for_mode(lookup_mode)

        def check_stream():
            if not Password:
                yield ndjson_line({"event": "error", "error": "NoPasswordEntered"})
                return
            if not selected_hash_ids:
                yield ndjson_line({"event": "error", "error": "NoHashTypes"})
                return
            if not selected_site_ids:
                yield ndjson_line({"event": "error", "error": "NoLookupSites"})
                return

            total_checks = len(planned_checks(selected_hash_ids, selected_site_ids))
            if total_checks == 0:
                yield ndjson_line({
                    "event": "log",
                    "level": "skip",
                    "message": "No lookup site currently covers the selected hash types.",
                })
                yield ndjson_line({"event": "error", "error": "NoCoveringSites"})
                return
            mode_label = "Fast mode stops at the first match." if stop_on_match else "Complete mode checks every selected source."
            yield ndjson_line({
                "event": "log",
                "level": "info",
                "message": f"Checking password across {total_checks} lookups: " + ", ".join(HASH_LABELS[item] for item in selected_hash_ids) + f". {mode_label}",
            })
            lookup = None
            raise_if_cancelled()
            for progress in iter_site_lookups(
                compute_hashes(Password),
                selected_hash_ids,
                stop_on_match=stop_on_match,
                selected_site_ids=selected_site_ids,
            ):
                if progress["event"] == "lookup_complete":
                    lookup = progress["lookup"]
                    continue
                payload = dict(progress)
                if progress["event"] == "site_start":
                    payload["level"] = "checking"
                    payload["message"] = f"Checking {progress['site']} for {progress['hash_type']}"
                yield ndjson_line(payload)

            if not lookup or lookup["outcome"] == "error":
                yield ndjson_line({"event": "error", "error": "LookupFailed"})
                return

            status = "Cracked" if lookup["outcome"] == "found" else "NotCracked"
            result = build_json_response(
                Password,
                status=status,
                lookup=lookup,
                hash_scope=hash_scope,
                selected_hash_types=selected_hash_ids,
            )
            result["event"] = "complete"
            result["lookupMode"] = lookup_mode
            try:
                result["analysis"] = analyze_password(Password, guidelines=get_guidelines())
            except ValueError:
                pass
            yield ndjson_line(result)

        return cancellable_stream(check_stream)
