"""Public developer JSON API routes (/dev/generate, /dev/check, /dev/analyse, /dev/compliance).

Designed for speed and reliability on both Render and local/self-hosted deployments:
- No API key or CSRF cookie required; protected by per-IP rate limits.
- CORS enabled (Access-Control-Allow-Origin: *) with OPTIONS preflight support.
- Password endpoints always return Cache-Control: no-store and never log or persist passwords.
- Fast HIBP k-anonymity lookup by default (~150ms), with opt-in full multi-source rainbow-table
  lookups (sites=all) or instant local-only generation (lookup=false).
"""

from __future__ import annotations

import threading
import time
from collections import defaultdict
from contextlib import contextmanager
from flask import jsonify, make_response, request

from ..compliance_catalog import COMPLIANCE_STANDARDS_CATALOG, PATTERN_PILLARS_CATALOG
from ..config import WEAK_PASSWORD_MESSAGE
from ..generation import (
    generate_password_until_clear,
    iter_generate_candidate,
    validate_generation_feasibility,
)
from ..guidelines import get_guidelines
from ..hash_lookup import ALL_HASH_TYPES, COMMON_HASH_TYPES, LOOKUP_SITE_OPTIONS, lookup_hashes

ALL_HASH_IDS = list(ALL_HASH_TYPES)
COMMON_HASH_IDS = list(COMMON_HASH_TYPES)
LOOKUP_SITE_IDS = [site["id"] for site in LOOKUP_SITE_OPTIONS]
from ..hashing import CharacterCount, compute_hashes
from ..password_analysis import MAX_PASSWORD_LENGTH, analyze_password
from ..request_guard import rate_limiter

DEV_LIMITS = {
    "/dev/generate": ((12, 60), (120, 3600)),
    "/dev/check": ((20, 60), (180, 3600)),
    "/dev/analyse": ((60, 60), (600, 3600)),
    "/dev/analyze": ((60, 60), (600, 3600)),
    "/dev/compliance": ((120, 60), (1200, 3600)),
    "/dev/openapi.json": ((120, 60), (1200, 3600)),
}

# Hard ceilings so Render's single-worker 8-thread Gunicorn stays responsive and never hangs.
DEV_LOOKUP_TIMEOUT_SECONDS = 15.0
DEV_GENERATE_MAX_ATTEMPTS = 4
DEV_GLOBAL_LOOKUP_CONCURRENCY = 4
DEV_PER_IP_LOOKUP_CONCURRENCY = 2

_dev_concurrency_lock = threading.Lock()
_dev_global_active = 0
_dev_ip_active: dict[str, int] = defaultdict(int)


@contextmanager
def _dev_lookup_slot(client_ip: str):
    """Non-blocking concurrency guard for outbound /dev network lookups."""
    global _dev_global_active
    acquired = False
    with _dev_concurrency_lock:
        if (
            _dev_global_active < DEV_GLOBAL_LOOKUP_CONCURRENCY
            and _dev_ip_active[client_ip] < DEV_PER_IP_LOOKUP_CONCURRENCY
        ):
            _dev_global_active += 1
            _dev_ip_active[client_ip] += 1
            acquired = True
    try:
        yield acquired
    finally:
        if acquired:
            with _dev_concurrency_lock:
                _dev_global_active = max(0, _dev_global_active - 1)
                remaining = _dev_ip_active.get(client_ip, 0) - 1
                if remaining <= 0:
                    _dev_ip_active.pop(client_ip, None)
                else:
                    _dev_ip_active[client_ip] = remaining


def _refund_dev_rate_limit(path: str):
    client_ip = request.remote_addr or "unknown"
    limits = DEV_LIMITS.get(path)
    if limits:
        rate_limiter().refund(client_ip, path, limits)

ALL_TARGETS = [
    "nist",
    "owasp",
    "cisa",
    "ncsc",
    "pcidss",
    "iso27001",
    "soc2",
    "hipaa",
    "cyberessentials",
    "cis",
    "gdpr_nis2",
    "bsi_anssi",
    "patterns",
    "guessing",
    "overview",
]

PRESET_DEFINITIONS = {
    "maximum": {
        "mode": "random",
        "length": 20,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["2", "2", "2", "2"],
        "exclude_ambiguous": False,
        "required_targets": list(ALL_TARGETS),
    },
    "balanced": {
        "mode": "memorable",
        "length": 16,
        "word_count": 4,
        "separator": "-",
        "capitalize": True,
        "include_number": True,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": list(ALL_TARGETS),
    },
    "baseline": {
        "mode": "random",
        "length": 12,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["patterns"],
    },
    "nist": {
        "mode": "random",
        "length": 15,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["nist"],
    },
    "owasp": {
        "mode": "random",
        "length": 15,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["owasp"],
    },
    "cisa": {
        "mode": "random",
        "length": 16,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["cisa"],
    },
    "ncsc": {
        "mode": "memorable",
        "length": 16,
        "word_count": 4,
        "separator": "-",
        "capitalize": True,
        "include_number": True,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["ncsc"],
    },
    "pcidss": {
        "mode": "random",
        "length": 12,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "2"],
        "exclude_ambiguous": False,
        "required_targets": ["pcidss"],
    },
    "iso27001": {
        "mode": "random",
        "length": 14,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["iso27001"],
    },
    "soc2": {
        "mode": "random",
        "length": 14,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["soc2"],
    },
    "hipaa": {
        "mode": "random",
        "length": 14,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["hipaa"],
    },
    "cyberessentials": {
        "mode": "memorable",
        "length": 15,
        "word_count": 3,
        "separator": "-",
        "capitalize": True,
        "include_number": True,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["cyberessentials"],
    },
    "cis": {
        "mode": "random",
        "length": 14,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["cis"],
    },
    "gdpr_nis2": {
        "mode": "random",
        "length": 15,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["gdpr_nis2"],
    },
    "bsi_anssi": {
        "mode": "random",
        "length": 16,
        "preferences": ["Lowercase", "Uppercase", "Symbols", "Numbers"],
        "minimums": ["1", "1", "1", "1"],
        "exclude_ambiguous": False,
        "required_targets": ["bsi_anssi"],
    },
}

PREF_MAP = {
    "lowercase": "Lowercase",
    "lower": "Lowercase",
    "uppercase": "Uppercase",
    "upper": "Uppercase",
    "symbols": "Symbols",
    "symbol": "Symbols",
    "numbers": "Numbers",
    "number": "Numbers",
    "digits": "Numbers",
}


def _cors_json(payload: dict, status: int = 200, cache_control: str = "no-store", rate_limit: int | None = None):
    response = make_response(jsonify(payload), status)
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Accept"
    response.headers["Cache-Control"] = cache_control
    if cache_control == "no-store":
        response.headers["Pragma"] = "no-cache"
    if rate_limit is not None:
        response.headers["X-RateLimit-Limit"] = f"{rate_limit}/min"
    return response


def _cors_preflight():
    response = make_response("", 204)
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Accept"
    response.headers["Access-Control-Max-Age"] = "86400"
    return response


def _check_dev_rate_limit(path: str):
    client_ip = request.remote_addr or "unknown"
    limits = DEV_LIMITS.get(path, ((30, 60), (300, 3600)))
    allowed, retry_after = rate_limiter().allow(client_ip, path, limits)
    if not allowed:
        resp = _cors_json(
            {
                "ok": False,
                "error": "RateLimited",
                "message": f"Rate limit exceeded for {path}. Try again in {retry_after} seconds.",
                "retryAfterSeconds": retry_after,
            },
            status=429,
        )
        resp.headers["Retry-After"] = str(retry_after)
        return resp
    return None


def _parse_bool(val, default: bool) -> bool:
    if val is None:
        return default
    if isinstance(val, bool):
        return val
    lower = str(val).strip().lower()
    if lower in ("1", "true", "yes", "on"):
        return True
    if lower in ("0", "false", "no", "off"):
        return False
    return default


def _parse_int(val, default: int, low: int, high: int) -> int:
    try:
        num = int(val)
    except (TypeError, ValueError):
        return default
    return max(low, min(high, num))


def _parse_list(val) -> list[str] | None:
    if val is None:
        return None
    if isinstance(val, (list, tuple)):
        return [str(x).strip() for x in val if str(x).strip()]
    text = str(val).strip()
    if not text:
        return []
    return [part.strip() for part in text.split(",") if part.strip()]


def _extract_input_dict() -> dict:
    """Merge query parameters, form fields, and JSON body (JSON body takes precedence)."""
    merged: dict = {}
    for key in request.args:
        values = request.args.getlist(key)
        merged[key] = values if len(values) > 1 else values[0]
    if request.method == "POST":
        if request.is_json:
            body = request.get_json(silent=True)
            if isinstance(body, dict):
                merged.update(body)
        elif request.form:
            for key in request.form:
                values = request.form.getlist(key)
                merged[key] = values if len(values) > 1 else values[0]
    return merged


def _resolve_sites(raw_sites, default_sites: list[str]) -> list[str]:
    if raw_sites is None:
        return list(default_sites)
    items = _parse_list(raw_sites)
    if not items:
        return list(default_sites)
    if len(items) == 1 and items[0].lower() == "all":
        return list(LOOKUP_SITE_IDS)
    allowed = set(LOOKUP_SITE_IDS)
    valid = [s.lower() for s in items if s.lower() in allowed]
    return list(dict.fromkeys(valid))


def _resolve_hashes(raw_scope, raw_hashes) -> tuple[str, list[str]]:
    scope = str(raw_scope or "common").strip().lower()
    if scope == "all":
        return "all", list(ALL_HASH_IDS)
    if scope == "specific":
        items = _parse_list(raw_hashes) or []
        allowed = set(ALL_HASH_IDS)
        valid = [h.lower() for h in items if h.lower() in allowed]
        return "specific", list(dict.fromkeys(valid)) or list(COMMON_HASH_IDS)
    return "common", list(COMMON_HASH_IDS)


def _compute_score(analysis: dict) -> int:
    counts = analysis.get("counts") or {}
    length = int(counts.get("length") or 0)
    entropy = float(analysis.get("entropyBits") or 0)
    compliance = analysis.get("compliance") or []
    check_groups = analysis.get("checkGroups") or []
    ct = analysis.get("crackTimes") or {}

    entropy_score = min(35, round((entropy / 80.0) * 35))
    passed_comp = sum(1 for item in compliance if item.get("passed"))
    comp_score = round((passed_comp / len(compliance)) * 25) if compliance else 0
    failed_patterns = sum(
        1 for g in check_groups for c in (g.get("checks") or []) if not c.get("passed")
    )
    pattern_score = max(0, 25 - failed_patterns * 7)
    guess_vals = [
        ct.get("onlineThrottled", ""),
        ct.get("onlineUnthrottled", ""),
        ct.get("offlineFastHash", ""),
        ct.get("offlineSlowHash", ""),
    ]
    guess_passed = sum(1 for v in guess_vals if "centuries" in v.lower() or "years" in v.lower())
    guess_score = round((guess_passed / 4) * 15)

    score = entropy_score + comp_score + pattern_score + guess_score
    if length < 6:
        score = min(score, 15)
    elif entropy < 20:
        score = min(score, 20)
    if not analysis.get("strong"):
        score = min(score, 74)
    return max(0, min(100, int(score)))


def _build_dev_generation_config(data: dict) -> tuple[str, dict]:
    """Translate clean /dev/generate JSON or query parameters into generation.py config."""
    # Support nested YAML/JSON shape (style/characters/compliance) as well as flat params
    style = data.get("style") if isinstance(data.get("style"), dict) else {}
    chars = data.get("characters") if isinstance(data.get("characters"), dict) else {}
    comp = data.get("compliance") if isinstance(data.get("compliance"), dict) else {}

    preset = str(data.get("preset") or "maximum").strip().lower()
    if preset not in PRESET_DEFINITIONS and preset != "custom":
        preset = "maximum"

    base = dict(PRESET_DEFINITIONS.get(preset, PRESET_DEFINITIONS["maximum"]))
    config = {
        "mode": base.get("mode", "random"),
        "length": base.get("length", 20),
        "word_count": base.get("word_count", 4),
        "separator": base.get("separator", "-"),
        "capitalize": base.get("capitalize", True),
        "include_number": base.get("include_number", True),
        "preferences": list(base.get("preferences", ["Lowercase", "Uppercase", "Symbols", "Numbers"])),
        "minimums": list(base.get("minimums", ["1", "1", "1", "1"])),
        "exclude_ambiguous": bool(base.get("exclude_ambiguous", False)),
        "required_targets": list(base.get("required_targets", ALL_TARGETS)),
    }

    raw_mode = data.get("mode") if data.get("mode") is not None else style.get("mode")
    if raw_mode is not None:
        m = str(raw_mode).strip().lower()
        if m in ("random", "memorable", "pronounceable"):
            config["mode"] = m

    raw_length = data.get("length") if data.get("length") is not None else style.get("length")
    if raw_length is not None:
        config["length"] = _parse_int(raw_length, config["length"], 8, 128)

    raw_words = data.get("words") if data.get("words") is not None else (
        data.get("wordCount") if data.get("wordCount") is not None else style.get("wordCount")
    )
    if raw_words is not None:
        max_words = 8 if config["mode"] == "memorable" else 7
        config["word_count"] = _parse_int(raw_words, config["word_count"], 3, max_words)

    raw_sep = data.get("sep") if data.get("sep") is not None else (
        data.get("wordSeparator") if data.get("wordSeparator") is not None else style.get("wordSeparator")
    )
    if raw_sep is not None:
        s = str(raw_sep)
        if s.strip().lower() == "space":
            s = " "
        if s in ("-", ".", "_", "/", " ", "random"):
            config["separator"] = s

    raw_cap = data.get("cap") if data.get("cap") is not None else (
        data.get("capitalizeWords") if data.get("capitalizeWords") is not None else style.get("capitalizeWords")
    )
    if raw_cap is not None:
        config["capitalize"] = _parse_bool(raw_cap, config["capitalize"])

    raw_num = data.get("num") if data.get("num") is not None else (
        data.get("includeNumber") if data.get("includeNumber") is not None else style.get("includeNumber")
    )
    if raw_num is not None:
        config["include_number"] = _parse_bool(raw_num, config["include_number"])

    raw_types = data.get("types") if data.get("types") is not None else chars.get("types")
    if raw_types is not None:
        parsed_types = _parse_list(raw_types) or []
        norm = [PREF_MAP[t.lower()] for t in parsed_types if t.lower() in PREF_MAP]
        if norm:
            config["preferences"] = list(dict.fromkeys(norm))

    raw_min = data.get("min") if data.get("min") is not None else chars.get("minimums")
    if raw_min is not None:
        if isinstance(raw_min, dict):
            order = ("Lowercase", "Uppercase", "Symbols", "Numbers")
            lower_map = {str(k).strip().lower(): v for k, v in raw_min.items()}
            config["minimums"] = [
                str(_parse_int(lower_map.get(name.lower()), 0, 0, 128))
                for name in order
            ]
        else:
            parts = _parse_list(raw_min) or []
            if len(parts) == 4:
                config["minimums"] = [str(_parse_int(p, 0, 0, 128)) for p in parts]

    raw_amb = data.get("noAmbiguous") if data.get("noAmbiguous") is not None else (
        data.get("excludeAmbiguous") if data.get("excludeAmbiguous") is not None else chars.get("excludeAmbiguous")
    )
    if raw_amb is not None:
        config["exclude_ambiguous"] = _parse_bool(raw_amb, config["exclude_ambiguous"])

    raw_targets = data.get("targets") if data.get("targets") is not None else comp.get("targets")
    if raw_targets is not None:
        parsed_targets = _parse_list(raw_targets)
        if parsed_targets is not None:
            allowed_targets = set(ALL_TARGETS)
            if len(parsed_targets) == 1 and parsed_targets[0].lower() == "none":
                config["required_targets"] = []
            elif len(parsed_targets) == 1 and parsed_targets[0].lower() == "all":
                config["required_targets"] = list(ALL_TARGETS)
            else:
                config["required_targets"] = list(
                    dict.fromkeys(t.lower() for t in parsed_targets if t.lower() in allowed_targets)
                )

    return preset, config


def register(app):
    @app.errorhandler(413)
    def payload_too_large(exc):
        if request.path.startswith("/dev/"):
            return _cors_json(
                {
                    "ok": False,
                    "endpoint": request.path,
                    "error": "PayloadTooLarge",
                    "message": "Request body exceeds the 64 KB limit.",
                },
                status=413,
            )
        return jsonify({"error": "PayloadTooLarge", "message": "Request body exceeds the 64 KB limit."}), 413

    @app.route("/dev/generate", methods=["GET", "POST", "OPTIONS"])
    def dev_generate():
        if request.method == "OPTIONS":
            return _cors_preflight()
        limited = _check_dev_rate_limit("/dev/generate")
        if limited:
            return limited

        started = time.perf_counter()
        data = _extract_input_dict()
        lookup_cfg = data.get("lookup") if isinstance(data.get("lookup"), dict) else {}

        preset, config = _build_dev_generation_config(data)
        guidelines = get_guidelines()

        conflicts = validate_generation_feasibility(config, guidelines)
        if conflicts:
            _refund_dev_rate_limit("/dev/generate")
            return _cors_json(
                {
                    "ok": False,
                    "endpoint": "/dev/generate",
                    "error": "IncompatibleSettings",
                    "message": "The requested settings cannot satisfy the selected compliance targets.",
                    "reasons": conflicts,
                },
                status=400,
                rate_limit=12,
            )

        perform_lookup = _parse_bool(
            data.get("lookup") if not isinstance(data.get("lookup"), dict) else lookup_cfg.get("enabled"),
            True,
        )
        hash_scope, selected_hash_ids = _resolve_hashes(
            data.get("hashScope") or lookup_cfg.get("hashScope"),
            data.get("hashes") or lookup_cfg.get("hashTypes"),
        )
        lookup_mode = str(data.get("lookupMode") or lookup_cfg.get("lookupMode") or "strict").strip().lower()
        if lookup_mode not in ("strict", "complete"):
            lookup_mode = "strict"
        # Default to fast HIBP k-anonymity (~150ms) for high Render/local reliability; pass sites=all for every source.
        selected_site_ids = _resolve_sites(
            data.get("sites") if data.get("sites") is not None else lookup_cfg.get("sites"),
            default_sites=["hibp"],
        )
        if perform_lookup and not selected_site_ids:
            _refund_dev_rate_limit("/dev/generate")
            return _cors_json(
                {
                    "ok": False,
                    "endpoint": "/dev/generate",
                    "error": "InvalidLookupSites",
                    "message": f"Unknown lookup sites. Allowed values: {', '.join(LOOKUP_SITE_IDS)} or 'all'.",
                },
                status=400,
                rate_limit=12,
            )

        include_analysis = _parse_bool(data.get("includeAnalysis"), True)
        include_hashes = _parse_bool(data.get("includeHashes"), True)

        if perform_lookup:
            client_ip = request.remote_addr or "unknown"
            with _dev_lookup_slot(client_ip) as acquired:
                if not acquired:
                    _refund_dev_rate_limit("/dev/generate")
                    resp = _cors_json(
                        {
                            "ok": False,
                            "endpoint": "/dev/generate",
                            "error": "Busy",
                            "message": "Too many concurrent lookups are currently running. Wait a moment or pass lookup=false for instant local generation.",
                        },
                        status=429,
                        rate_limit=12,
                    )
                    resp.headers["Retry-After"] = "2"
                    return resp
                password_generated, attempts, lookup = generate_password_until_clear(
                    config,
                    selected_hash_ids,
                    stop_on_match=(lookup_mode == "strict"),
                    selected_site_ids=selected_site_ids,
                    max_attempts=DEV_GENERATE_MAX_ATTEMPTS,
                    max_seconds=DEV_LOOKUP_TIMEOUT_SECONDS,
                )
            if lookup.get("outcome") == "error":
                return _cors_json(
                    {
                        "ok": False,
                        "endpoint": "/dev/generate",
                        "error": "LookupFailed",
                        "message": "Online lookup failed or timed out. Retry or pass lookup=false for instant local generation.",
                    },
                    status=502,
                    rate_limit=12,
                )
            if not password_generated:
                return _cors_json(
                    {
                        "ok": False,
                        "endpoint": "/dev/generate",
                        "error": "NoSafePasswordFound",
                        "message": WEAK_PASSWORD_MESSAGE,
                    },
                    status=422,
                    rate_limit=12,
                )
            lookup_payload = {
                "performed": True,
                "mode": lookup_mode,
                "hashScope": hash_scope,
                "sitesQueried": selected_site_ids,
                "attempts": len(attempts),
                "outcome": lookup.get("outcome"),
                "matches": lookup.get("matches", []),
                "sites": lookup.get("sites", []),
            }
        else:
            password_generated = None
            last_reasons = []
            for step in iter_generate_candidate(config, guidelines=guidelines):
                if step["event"] == "candidate_ready":
                    password_generated = step["password"]
                elif step["event"] == "candidate_exhausted":
                    last_reasons = step.get("reasons") or []
            if not password_generated:
                return _cors_json(
                    {
                        "ok": False,
                        "endpoint": "/dev/generate",
                        "error": "IncompatibleSettings",
                        "message": "Could not generate a candidate matching all selected targets.",
                        "reasons": last_reasons,
                    },
                    status=400,
                )
            lookup_payload = {
                "performed": False,
                "note": "Skipped online leak/rainbow-table lookup (lookup=false).",
            }

        include_storage_hashes = _parse_bool(data.get("includeStorageHashes"), False)
        analysis = analyze_password(
            password_generated,
            guidelines=guidelines,
            include_storage_hashes=include_storage_hashes,
        )
        if not include_storage_hashes:
            analysis.pop("storageHashes", None)

        counts = CharacterCount(password_generated)
        result = {
            "ok": True,
            "endpoint": "/dev/generate",
            "password": password_generated,
            "strength": analysis.get("passwordstrength"),
            "strong": bool(analysis.get("strong")),
            "score": _compute_score(analysis),
            "counts": {
                "length": len(password_generated),
                "lowercase": counts[0],
                "uppercase": counts[1],
                "symbols": counts[2],
                "numbers": counts[3],
            },
            "config": {
                "preset": preset,
                "mode": config["mode"],
                "length": config["length"],
                "preferences": config["preferences"],
                "excludeAmbiguous": config["exclude_ambiguous"],
                "targets": config["required_targets"],
            },
            "lookup": lookup_payload,
            "meta": {
                "durationMs": round((time.perf_counter() - started) * 1000, 1),
                "stored": False,
            },
        }
        if include_hashes:
            result["hashes"] = compute_hashes(password_generated)
        if include_analysis:
            result["analysis"] = analysis
        return _cors_json(result, rate_limit=12)

    @app.route("/dev/check", methods=["GET", "POST", "OPTIONS"])
    def dev_check():
        if request.method == "OPTIONS":
            return _cors_preflight()
        limited = _check_dev_rate_limit("/dev/check")
        if limited:
            return limited

        started = time.perf_counter()
        data = _extract_input_dict()
        password = str(data.get("password") or "")
        if not password:
            _refund_dev_rate_limit("/dev/check")
            return _cors_json(
                {
                    "ok": False,
                    "endpoint": "/dev/check",
                    "error": "NoPasswordEntered",
                    "message": "Provide a 'password' field in a JSON POST body (recommended) or query string.",
                },
                status=400,
                rate_limit=20,
            )
        if len(password) > MAX_PASSWORD_LENGTH:
            _refund_dev_rate_limit("/dev/check")
            return _cors_json(
                {
                    "ok": False,
                    "endpoint": "/dev/check",
                    "error": "PasswordTooLong",
                    "message": f"Password must be {MAX_PASSWORD_LENGTH} characters or fewer.",
                },
                status=400,
                rate_limit=20,
            )

        hash_scope, selected_hash_ids = _resolve_hashes(data.get("hashScope"), data.get("hashes"))
        lookup_mode = str(data.get("lookupMode") or "strict").strip().lower()
        if lookup_mode not in ("strict", "complete"):
            lookup_mode = "strict"
        selected_site_ids = _resolve_sites(data.get("sites"), default_sites=["hibp"])
        if not selected_site_ids:
            _refund_dev_rate_limit("/dev/check")
            return _cors_json(
                {
                    "ok": False,
                    "endpoint": "/dev/check",
                    "error": "InvalidLookupSites",
                    "message": f"Unknown lookup sites. Allowed values: {', '.join(LOOKUP_SITE_IDS)} or 'all'.",
                },
                status=400,
                rate_limit=20,
            )

        hashes = compute_hashes(password)
        client_ip = request.remote_addr or "unknown"
        with _dev_lookup_slot(client_ip) as acquired:
            if not acquired:
                _refund_dev_rate_limit("/dev/check")
                resp = _cors_json(
                    {
                        "ok": False,
                        "endpoint": "/dev/check",
                        "error": "Busy",
                        "message": "Too many concurrent lookups are currently running. Wait a moment and retry.",
                    },
                    status=429,
                    rate_limit=20,
                )
                resp.headers["Retry-After"] = "2"
                return resp
            lookup = lookup_hashes(
                hashes,
                selected_hash_ids,
                stop_on_match=(lookup_mode == "strict"),
                selected_site_ids=selected_site_ids,
                max_seconds=DEV_LOOKUP_TIMEOUT_SECONDS,
            )
        if lookup.get("outcome") == "error":
            return _cors_json(
                {
                    "ok": False,
                    "endpoint": "/dev/check",
                    "error": "LookupFailed",
                    "message": "Could not reach the selected lookup sources in time. Please try again.",
                },
                status=502,
                rate_limit=20,
            )

        compromised = lookup.get("outcome") == "found"
        include_analysis = _parse_bool(data.get("includeAnalysis"), True)
        include_hashes = _parse_bool(data.get("includeHashes"), True)

        meta = {
            "durationMs": round((time.perf_counter() - started) * 1000, 1),
            "stored": False,
        }
        if request.method == "GET":
            meta["privacyTip"] = "Use POST with a JSON body for real passwords so they never appear in URL logs."

        result = {
            "ok": True,
            "endpoint": "/dev/check",
            "compromised": compromised,
            "status": "Cracked" if compromised else "NotCracked",
            "lookup": {
                "mode": lookup_mode,
                "hashScope": hash_scope,
                "sitesQueried": selected_site_ids,
                "outcome": lookup.get("outcome"),
                "matches": lookup.get("matches", []),
                "sites": lookup.get("sites", []),
                "skipped": lookup.get("skipped", []),
            },
            "meta": meta,
        }
        if include_hashes:
            result["hashes"] = hashes
        if include_analysis:
            include_storage_hashes = _parse_bool(data.get("includeStorageHashes"), False)
            analysis = analyze_password(
                password,
                guidelines=get_guidelines(),
                include_storage_hashes=include_storage_hashes,
            )
            if not include_storage_hashes:
                analysis.pop("storageHashes", None)
            result["score"] = _compute_score(analysis)
            result["strength"] = analysis.get("passwordstrength")
            result["analysis"] = analysis
        return _cors_json(result, rate_limit=20)

    @app.route("/dev/analyse", methods=["GET", "POST", "OPTIONS"])
    @app.route("/dev/analyze", methods=["GET", "POST", "OPTIONS"])
    def dev_analyse():
        if request.method == "OPTIONS":
            return _cors_preflight()
        limited = _check_dev_rate_limit(request.path)
        if limited:
            return limited

        started = time.perf_counter()
        data = _extract_input_dict()
        password = str(data.get("password") or "")
        salt = str(data.get("salt") or "")
        pepper = str(data.get("pepper") or "")
        if not password:
            _refund_dev_rate_limit(request.path)
            return _cors_json(
                {
                    "ok": False,
                    "endpoint": "/dev/analyse",
                    "error": "NoPasswordEntered",
                    "message": "Provide a 'password' field in a JSON POST body (recommended) or query string.",
                },
                status=400,
                rate_limit=60,
            )
        include_storage_hashes = _parse_bool(data.get("includeStorageHashes"), False)
        try:
            analysis = analyze_password(
                password,
                salt=salt,
                pepper=pepper,
                guidelines=get_guidelines(),
                include_storage_hashes=include_storage_hashes,
            )
        except ValueError as exc:
            return _cors_json(
                {
                    "ok": False,
                    "endpoint": "/dev/analyse",
                    "error": "PasswordTooLong" if str(exc) == "too_long" else "InvalidInput",
                    "message": f"Password, salt, and pepper must each be {MAX_PASSWORD_LENGTH} characters or fewer.",
                },
                status=400,
            )

        if not include_storage_hashes:
            analysis.pop("storageHashes", None)
        if not _parse_bool(data.get("includeHashes"), True):
            analysis.pop("hashes", None)
            analysis.pop("hashMap", None)

        meta = {
            "durationMs": round((time.perf_counter() - started) * 1000, 1),
            "stored": False,
            "localOnly": True,
        }
        if request.method == "GET":
            meta["privacyTip"] = "Use POST with a JSON body for real passwords so they never appear in URL logs."

        compliance = analysis.get("compliance") or []
        check_groups = analysis.get("checkGroups") or []
        total_pattern_checks = sum(len(g.get("checks") or []) for g in check_groups)
        passed_pattern_checks = sum(
            1 for g in check_groups for c in (g.get("checks") or []) if c.get("passed")
        )

        return _cors_json(
            {
                "ok": True,
                "endpoint": "/dev/analyse",
                "strength": analysis.get("passwordstrength"),
                "strong": bool(analysis.get("strong")),
                "score": _compute_score(analysis),
                "summary": {
                    "entropyBits": analysis.get("entropyBits"),
                    "compliancePassed": sum(1 for item in compliance if item.get("passed")),
                    "complianceTotal": len(compliance),
                    "patternsPassed": passed_pattern_checks,
                    "patternsTotal": total_pattern_checks,
                },
                "analysis": analysis,
                "meta": meta,
            },
            rate_limit=60,
        )

    @app.route("/dev/compliance", methods=["GET", "OPTIONS"])
    def dev_compliance():
        if request.method == "OPTIONS":
            return _cors_preflight()
        limited = _check_dev_rate_limit("/dev/compliance")
        if limited:
            return limited

        started = time.perf_counter()
        standard_filter = (request.args.get("standard") or "").strip().lower()
        pillar_filter = (request.args.get("pillar") or "").strip().lower()

        standards = list(COMPLIANCE_STANDARDS_CATALOG)
        pillars = list(PATTERN_PILLARS_CATALOG)

        if standard_filter:
            standards = [s for s in standards if s["id"] == standard_filter or standard_filter in s["shortName"].lower()]
        if pillar_filter:
            pillars = [
                p for p in pillars
                if p["id"] == pillar_filter or str(p["number"]) == pillar_filter or pillar_filter in p["title"].lower()
            ]

        guidelines = get_guidelines()
        return _cors_json(
            {
                "ok": True,
                "endpoint": "/dev/compliance",
                "counts": {
                    "standards": len(standards),
                    "pillars": len(pillars),
                    "patternChecks": sum(p["checksCount"] for p in pillars),
                },
                "standards": standards,
                "patternPillars": pillars,
                "publishedRules": guidelines.get("rules") or {},
                "presets": sorted(PRESET_DEFINITIONS.keys()),
                "lookupSites": list(LOOKUP_SITE_IDS),
                "hashTypes": list(ALL_HASH_IDS),
                "meta": {
                    "durationMs": round((time.perf_counter() - started) * 1000, 1),
                    "guidelineSource": guidelines.get("source"),
                    "lastUpdated": guidelines.get("lastUpdated"),
                },
            },
            cache_control="public, max-age=300",
        )

    @app.route("/dev/openapi.json", methods=["GET", "OPTIONS"])
    def dev_openapi():
        if request.method == "OPTIONS":
            return _cors_preflight()
        limited = _check_dev_rate_limit("/dev/openapi.json")
        if limited:
            return limited

        server_url = request.host_url.rstrip("/")
        preset_enum = ["maximum", "balanced", "baseline", "custom", *sorted(k for k in PRESET_DEFINITIONS if k not in ("maximum", "balanced", "baseline"))]
        generate_params = [
            {"name": "preset", "in": "query", "schema": {"type": "string", "enum": preset_enum, "default": "maximum"}, "description": "Quick or compliance standard preset."},
            {"name": "mode", "in": "query", "schema": {"type": "string", "enum": ["random", "memorable", "pronounceable"], "default": "random"}, "description": "Password style."},
            {"name": "length", "in": "query", "schema": {"type": "integer", "minimum": 8, "maximum": 128, "default": 20}, "description": "Exact length (random) or minimum length (passphrase)."},
            {"name": "types", "in": "query", "schema": {"type": "string", "default": "Lowercase,Uppercase,Symbols,Numbers"}, "description": "Comma-separated enabled character types."},
            {"name": "min", "in": "query", "schema": {"type": "string", "default": "2,2,2,2"}, "description": "Comma-separated minimums for Lowercase,Uppercase,Symbols,Numbers."},
            {"name": "noAmbiguous", "in": "query", "schema": {"type": "boolean", "default": False}, "description": "Exclude ambiguous characters (0/O, 1/l/I, |)."},
            {"name": "words", "in": "query", "schema": {"type": "integer", "minimum": 3, "maximum": 8, "default": 4}, "description": "Word or syllable count for memorable/pronounceable modes."},
            {"name": "sep", "in": "query", "schema": {"type": "string", "enum": ["-", ".", "_", "/", "space", "random"], "default": "-"}, "description": "Word separator for memorable/pronounceable modes."},
            {"name": "cap", "in": "query", "schema": {"type": "boolean", "default": True}, "description": "Capitalise words in memorable/pronounceable modes."},
            {"name": "num", "in": "query", "schema": {"type": "boolean", "default": True}, "description": "Include random digits in memorable/pronounceable modes."},
            {"name": "targets", "in": "query", "schema": {"type": "string", "default": "all"}, "description": "Comma-separated compliance/quality targets (or 'all' / 'none')."},
            {"name": "lookup", "in": "query", "schema": {"type": "boolean", "default": True}, "description": "Run online breach/rainbow-table lookup (false = instant local generation)."},
            {"name": "sites", "in": "query", "schema": {"type": "string", "default": "hibp"}, "description": "Lookup sites: 'hibp', 'all', or comma-separated IDs."},
            {"name": "lookupMode", "in": "query", "schema": {"type": "string", "enum": ["strict", "complete"], "default": "strict"}, "description": "strict stops on first match; complete checks every selected source."},
            {"name": "hashScope", "in": "query", "schema": {"type": "string", "enum": ["common", "all", "specific"], "default": "common"}, "description": "Which hash algorithms to check."},
            {"name": "hashes", "in": "query", "schema": {"type": "string"}, "description": "Comma-separated hash IDs when hashScope=specific."},
            {"name": "includeAnalysis", "in": "query", "schema": {"type": "boolean", "default": True}, "description": "Include full 48-check strength & 12-standard compliance analysis."},
            {"name": "includeHashes", "in": "query", "schema": {"type": "boolean", "default": True}, "description": "Include fast cryptographic hashes."},
            {"name": "includeStorageHashes", "in": "query", "schema": {"type": "boolean", "default": False}, "description": "Include sample Argon2id, scrypt, PBKDF2, and bcrypt hashes."},
        ]

        spec = {
            "openapi": "3.1.0",
            "info": {
                "title": "StablePass Developer API",
                "version": "2.3.0",
                "description": "Free, zero-storage JSON API for rainbow-table-safe password generation, breach checking, 48-check local strength analysis, and 12 password compliance standards.",
                "license": {"name": "Open Source", "url": "https://github.com/samdavi/StablePass"},
            },
            "servers": [{"url": server_url}],
            "paths": {
                "/dev/generate": {
                    "get": {
                        "summary": "Generate a compliant password (Query Params)",
                        "tags": ["Generate"],
                        "parameters": generate_params,
                        "responses": {
                            "200": {"description": "Generated password with strength score, lookup status, hashes, and analysis."},
                            "400": {"description": "IncompatibleSettings or InvalidLookupSites."},
                            "429": {"description": "Rate limit exceeded (12/min per IP)."},
                        },
                    },
                    "post": {
                        "summary": "Generate a compliant password (JSON Body)",
                        "tags": ["Generate"],
                        "requestBody": {
                            "required": False,
                            "content": {
                                "application/json": {
                                    "schema": {
                                        "type": "object",
                                        "properties": {
                                            "preset": {"type": "string", "enum": preset_enum, "default": "maximum"},
                                            "mode": {"type": "string", "enum": ["random", "memorable", "pronounceable"]},
                                            "length": {"type": "integer", "minimum": 8, "maximum": 128},
                                            "types": {"type": "array", "items": {"type": "string", "enum": ["Lowercase", "Uppercase", "Symbols", "Numbers"]}},
                                            "min": {"type": "object"},
                                            "noAmbiguous": {"type": "boolean"},
                                            "words": {"type": "integer", "minimum": 3, "maximum": 8},
                                            "sep": {"type": "string", "enum": ["-", ".", "_", "/", "space", "random"]},
                                            "cap": {"type": "boolean"},
                                            "num": {"type": "boolean"},
                                            "targets": {"type": "array", "items": {"type": "string", "enum": ALL_TARGETS}},
                                            "lookup": {"type": "boolean", "default": True},
                                            "sites": {"oneOf": [{"type": "string"}, {"type": "array", "items": {"type": "string", "enum": LOOKUP_SITE_IDS}}]},
                                            "lookupMode": {"type": "string", "enum": ["strict", "complete"]},
                                            "hashScope": {"type": "string", "enum": ["common", "all", "specific"]},
                                            "hashes": {"type": "array", "items": {"type": "string", "enum": ALL_HASH_IDS}},
                                            "includeAnalysis": {"type": "boolean", "default": True},
                                            "includeHashes": {"type": "boolean", "default": True},
                                            "includeStorageHashes": {"type": "boolean", "default": False},
                                        },
                                    }
                                }
                            },
                        },
                        "responses": {
                            "200": {"description": "Generated password JSON response."},
                            "400": {"description": "IncompatibleSettings or invalid options."},
                            "429": {"description": "Rate limit exceeded."},
                        },
                    },
                },
                "/dev/check": {
                    "post": {
                        "summary": "Check a password against breach & rainbow-table sources",
                        "tags": ["Check"],
                        "requestBody": {
                            "required": True,
                            "content": {
                                "application/json": {
                                    "schema": {
                                        "type": "object",
                                        "required": ["password"],
                                        "properties": {
                                            "password": {"type": "string", "maxLength": MAX_PASSWORD_LENGTH},
                                            "sites": {"oneOf": [{"type": "string"}, {"type": "array", "items": {"type": "string", "enum": LOOKUP_SITE_IDS}}], "default": ["hibp"]},
                                            "lookupMode": {"type": "string", "enum": ["strict", "complete"], "default": "strict"},
                                            "hashScope": {"type": "string", "enum": ["common", "all", "specific"], "default": "common"},
                                            "hashes": {"type": "array", "items": {"type": "string", "enum": ALL_HASH_IDS}},
                                            "includeAnalysis": {"type": "boolean", "default": True},
                                            "includeHashes": {"type": "boolean", "default": True},
                                            "includeStorageHashes": {"type": "boolean", "default": False},
                                        },
                                    }
                                }
                            },
                        },
                        "responses": {
                            "200": {"description": "Compromise status, matched sources, hashes, and optional analysis."},
                            "400": {"description": "NoPasswordEntered, PasswordTooLong, or InvalidLookupSites."},
                            "429": {"description": "Rate limit exceeded (20/min per IP)."},
                        },
                    }
                },
                "/dev/analyse": {
                    "post": {
                        "summary": "Analyse password strength locally across 48 pattern checks & 12 standards",
                        "tags": ["Analyse"],
                        "requestBody": {
                            "required": True,
                            "content": {
                                "application/json": {
                                    "schema": {
                                        "type": "object",
                                        "required": ["password"],
                                        "properties": {
                                            "password": {"type": "string", "maxLength": MAX_PASSWORD_LENGTH},
                                            "salt": {"type": "string", "maxLength": MAX_PASSWORD_LENGTH},
                                            "pepper": {"type": "string", "maxLength": MAX_PASSWORD_LENGTH},
                                            "includeHashes": {"type": "boolean", "default": True},
                                            "includeStorageHashes": {"type": "boolean", "default": False},
                                        },
                                    }
                                }
                            },
                        },
                        "responses": {
                            "200": {"description": "Strength verdict, 0-100 score, 48 pattern checks, 12 compliance standards, and crack times."},
                            "400": {"description": "NoPasswordEntered or PasswordTooLong."},
                            "429": {"description": "Rate limit exceeded (60/min per IP)."},
                        },
                    }
                },
                "/dev/compliance": {
                    "get": {
                        "summary": "Fetch all 12 industry compliance standards and 7 local pattern pillars",
                        "tags": ["Compliance"],
                        "parameters": [
                            {"name": "standard", "in": "query", "schema": {"type": "string", "enum": [s["id"] for s in COMPLIANCE_STANDARDS_CATALOG]}},
                            {"name": "pillar", "in": "query", "schema": {"type": "string", "enum": [p["id"] for p in PATTERN_PILLARS_CATALOG]}},
                        ],
                        "responses": {
                            "200": {"description": "Structured JSON catalog of standards, pillars, rules, presets, hashes, and lookup sources."},
                        },
                    }
                },
            },
        }
        return _cors_json(spec, cache_control="public, max-age=300")
