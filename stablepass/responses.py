"""JSON payloads and cancellable NDJSON streams for lookup routes."""

from __future__ import annotations

import json
import threading
import time

from flask import Response, request, stream_with_context

from .hash_catalog import HASH_JSON_FIELDS
from .hash_lookup import HASH_LABELS, LookupCancelled, bind_lookup_cancel, clear_lookup_cancel, iter_lookups
from .hashing import CharacterCount, compute_hashes, passwordstrength
from .request_guard import finish_lookup, start_lookup
from .request_io import lookup_id_from_request


def build_json_response(password, include_password=False, status=None, lookup=None, attempts=None, hash_scope=None, selected_hash_types=None):
    hashes = compute_hashes(password)
    counts = CharacterCount(password)
    response = {
        "hashes": hashes,
        "LowercaseCount": counts[1],
        "UppercaseCount": counts[2],
        "SymbolCount": counts[3],
        "NumbersCount": counts[4],
        "passwordcharactersorder": counts[0],
        "passwordstrength": passwordstrength(password),
    }
    for item in HASH_JSON_FIELDS:
        response[item["json"]] = hashes[item["id"]]
    if include_password:
        response["password"] = password
    if status is not None:
        response["passwordstatus"] = status
    if lookup is not None:
        response["lookup"] = lookup
        response["matches"] = lookup.get("matches", [])
    if attempts is not None:
        response["attempts"] = attempts
    if hash_scope is not None:
        response["hashScope"] = hash_scope
    if selected_hash_types is not None:
        response["selectedHashTypes"] = [
            {"id": hash_id, "label": HASH_LABELS[hash_id]}
            for hash_id in selected_hash_types
        ]
    return response


def ndjson_line(payload):
    return json.dumps(payload) + "\n"


def stream_response(generator):
    return Response(
        stream_with_context(generator),
        mimetype="application/x-ndjson",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


MAX_STREAM_SECONDS = 45
STALL_TIMEOUT_SECONDS = 15


def cancellable_stream(build_generator):
    lookup_id = lookup_id_from_request()
    client_ip = request.environ.get("stablepass.lookup_ip") or request.remote_addr or "unknown"
    cancel_event = start_lookup(lookup_id, client_ip)
    done_event = threading.Event()
    started_at = time.monotonic()
    last_activity = [started_at]
    timeout_reason: list[str | None] = [None]

    def watchdog():
        while not done_event.wait(1.0):
            now = time.monotonic()
            if now - started_at > MAX_STREAM_SECONDS:
                timeout_reason[0] = "Lookup took too long and was stopped automatically. Try Fast mode or fewer hash types."
                cancel_event.set()
                return
            if now - last_activity[0] > STALL_TIMEOUT_SECONDS:
                timeout_reason[0] = "Lookup stalled waiting on upstream sources and was stopped automatically. Please try again."
                cancel_event.set()
                return

    watcher = threading.Thread(target=watchdog, daemon=True)
    watcher.start()

    def live_stream():
        bind_lookup_cancel(cancel_event)
        try:
            for chunk in build_generator():
                last_activity[0] = time.monotonic()
                yield chunk
        except LookupCancelled:
            cancel_event.set()
            if timeout_reason[0]:
                yield ndjson_line({
                    "event": "error",
                    "error": "TimedOut",
                    "message": timeout_reason[0],
                })
            else:
                yield ndjson_line({
                    "event": "error",
                    "error": "Stopped",
                    "message": "Lookup stopped.",
                })
        except GeneratorExit:
            cancel_event.set()
            raise
        finally:
            done_event.set()
            clear_lookup_cancel()
            finish_lookup(lookup_id)

    return stream_response(live_stream())


def summarize_lookup(site_results, matches):
    successful_checks = [item for item in site_results if item["status"] != "error"]
    if matches:
        outcome = "found"
    elif not successful_checks:
        outcome = "error"
    else:
        outcome = "clear"
    return {
        "outcome": outcome,
        "matches": matches,
        "sites": site_results,
        "sites_checked": len(site_results),
        "sites_available": len(successful_checks),
    }


def iter_site_lookups(hashes, selected_hash_ids, stop_on_match=False, selected_site_ids=None, site_health=None):
    yield from iter_lookups(
        hashes,
        selected_hash_ids,
        stop_on_match=stop_on_match,
        selected_site_ids=selected_site_ids,
        site_health=site_health,
    )
