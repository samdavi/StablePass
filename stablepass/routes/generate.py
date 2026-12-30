"""Password generation routes, including the live lookup stream."""

from __future__ import annotations

from flask import jsonify

from ..config import MAX_GENERATION_ATTEMPTS, WEAK_PASSWORD_MESSAGE
from ..generation import generate_candidate, generate_password_until_clear, parse_generation_request
from ..guidelines import get_guidelines
from ..hash_lookup import HASH_LABELS, planned_checks, raise_if_cancelled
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
    @app.route("/process", methods=["POST"])
    def process():
        parsed = parse_generation_request()
        if not parsed:
            return jsonify({"error": "Nothing Selected"})

        hash_scope, selected_hash_ids = selected_hash_types_from_request()
        selected_site_ids = selected_lookup_sites_from_request()
        lookup_mode = lookup_mode_from_request()
        if not selected_hash_ids:
            return jsonify({"error": "NoHashTypes"})
        if not selected_site_ids:
            return jsonify({"error": "NoLookupSites"})
        passwordGenerated, attempts, lookup = generate_password_until_clear(
            parsed,
            selected_hash_ids,
            stop_on_match=stop_on_match_for_mode(lookup_mode),
            selected_site_ids=selected_site_ids,
        )

        if lookup.get("outcome") == "error":
            return jsonify({"error": "LookupFailed"})
        if not passwordGenerated:
            return jsonify({"error": "NoSafePasswordFound", "message": WEAK_PASSWORD_MESSAGE})

        payload = build_json_response(
            passwordGenerated,
            include_password=True,
            lookup=lookup,
            attempts=attempts,
            hash_scope=hash_scope,
            selected_hash_types=selected_hash_ids,
        )
        payload["lookupMode"] = lookup_mode
        payload["analysis"] = analyze_password(passwordGenerated, guidelines=get_guidelines())
        return jsonify(payload)

    @app.route("/process-stream", methods=["POST"])
    def process_stream():
        parsed = parse_generation_request()
        if not parsed:
            def error_stream():
                yield ndjson_line({"event": "error", "error": "Nothing Selected"})
            return stream_response(error_stream())

        hash_scope, selected_hash_ids = selected_hash_types_from_request()
        selected_site_ids = selected_lookup_sites_from_request()
        lookup_mode = lookup_mode_from_request()
        stop_on_match = stop_on_match_for_mode(lookup_mode)
        if not selected_hash_ids:
            def missing_hash_stream():
                yield ndjson_line({"event": "error", "error": "NoHashTypes"})
            return stream_response(missing_hash_stream())
        if not selected_site_ids:
            def missing_site_stream():
                yield ndjson_line({"event": "error", "error": "NoLookupSites"})
            return stream_response(missing_site_stream())

        def live_stream():
            attempts = []
            previous_password = None
            site_health = {}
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
                "message": "Searching " + ", ".join(HASH_LABELS[item] for item in selected_hash_ids) + f" across {total_checks} site checks. {mode_label}",
            })
            for attempt_number in range(1, MAX_GENERATION_ATTEMPTS + 1):
                raise_if_cancelled()
                passwordGenerated = generate_candidate(parsed)
                if previous_password:
                    yield ndjson_line({
                        "event": "log",
                        "level": "info",
                        "message": f"Password changed. Discarded '{previous_password}' and generated candidate {attempt_number}: {passwordGenerated}",
                    })
                else:
                    yield ndjson_line({
                        "event": "log",
                        "level": "info",
                        "message": f"Generated candidate {attempt_number}: {passwordGenerated}",
                    })
                yield ndjson_line({
                    "event": "attempt_start",
                    "attempt": attempt_number,
                    "max_attempts": MAX_GENERATION_ATTEMPTS,
                    "password": passwordGenerated,
                    "site_total": total_checks,
                })

                lookup = None
                for progress in iter_site_lookups(
                    compute_hashes(passwordGenerated),
                    selected_hash_ids,
                    stop_on_match=stop_on_match,
                    selected_site_ids=selected_site_ids,
                    site_health=site_health,
                ):
                    if progress["event"] == "lookup_complete":
                        lookup = progress["lookup"]
                        continue
                    payload = dict(progress)
                    payload["attempt"] = attempt_number
                    payload["max_attempts"] = MAX_GENERATION_ATTEMPTS
                    payload["password"] = passwordGenerated
                    if progress["event"] == "site_start":
                        payload["level"] = "checking"
                        payload["message"] = f"Checking {progress['site']} for {progress['hash_type']}"
                    yield ndjson_line(payload)

                if not lookup:
                    yield ndjson_line({"event": "error", "error": "LookupFailed"})
                    return
                passed = lookup["outcome"] == "clear"
                attempt_record = {
                    "attempt": attempt_number,
                    "password": passwordGenerated,
                    "result": "pass" if passed else "fail",
                    "outcome": lookup["outcome"],
                    "matches": lookup["matches"],
                    "sites": lookup["sites"],
                    "skipped": lookup["skipped"],
                }
                attempts.append(attempt_record)
                if passed:
                    message = f"PASS candidate {attempt_number}: {passwordGenerated} cleared the sites that responded."
                elif lookup["outcome"] == "found":
                    match_names = ", ".join(f"{item['site']} ({item['hash_type']})" for item in lookup["matches"])
                    message = f"FAIL candidate {attempt_number}: {passwordGenerated} matched on {match_names}."
                else:
                    message = f"FAIL candidate {attempt_number}: every lookup was skipped, so this password was not accepted."
                yield ndjson_line({
                    "event": "attempt_result",
                    "level": "pass" if passed else "fail",
                    "message": message,
                    **attempt_record,
                })

                if lookup["outcome"] == "error":
                    yield ndjson_line({"event": "error", "error": "LookupFailed"})
                    return
                if passed:
                    result = build_json_response(
                        passwordGenerated,
                        include_password=True,
                        lookup=lookup,
                        attempts=attempts,
                        hash_scope=hash_scope,
                        selected_hash_types=selected_hash_ids,
                    )
                    result["event"] = "complete"
                    result["lookupMode"] = lookup_mode
                    result["analysis"] = analyze_password(passwordGenerated, guidelines=get_guidelines())
                    yield ndjson_line(result)
                    return
                previous_password = passwordGenerated

            yield ndjson_line({
                "event": "log",
                "level": "fail",
                "message": WEAK_PASSWORD_MESSAGE,
            })
            yield ndjson_line({
                "event": "error",
                "error": "NoSafePasswordFound",
                "message": WEAK_PASSWORD_MESSAGE,
            })

        return cancellable_stream(live_stream)
