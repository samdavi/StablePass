"""Fetch and cache public password guidance for the Analyze page.

The checker itself stays local. This module only refreshes the published
rules from OWASP, NIST, CISA, and NCSC so the Analyze page can show what
those sources currently say, plus a last-updated time.
"""

from __future__ import annotations

import json
import os
import re
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser

USER_AGENT = "StablePass/2.0 (password analyzer; +https://github.com/samdavi/StablePass)"
REQUEST_TIMEOUT = 8
REFRESH_SECONDS = 24 * 60 * 60
CACHE_NAME = "guidelines_cache.json"

SOURCES = (
    {
        "id": "owasp-auth",
        "name": "OWASP Authentication Cheat Sheet",
        "url": "https://raw.githubusercontent.com/OWASP/CheatSheetSeries/master/cheatsheets/Authentication_Cheat_Sheet.md",
        "page": "https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html",
    },
    {
        "id": "owasp-storage",
        "name": "OWASP Password Storage Cheat Sheet",
        "url": "https://raw.githubusercontent.com/OWASP/CheatSheetSeries/master/cheatsheets/Password_Storage_Cheat_Sheet.md",
        "page": "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html",
    },
    {
        "id": "owasp-asvs",
        "name": "OWASP ASVS 5.0 Password Security",
        "url": "https://raw.githubusercontent.com/OWASP/ASVS/master/5.0/en/0x15-V6-Authentication.md",
        "page": "https://github.com/OWASP/ASVS/blob/master/5.0/en/0x15-V6-Authentication.md",
    },
    {
        "id": "nist",
        "name": "NIST SP 800-63B-4",
        "url": "https://pages.nist.gov/800-63-4/sp800-63b.html",
        "page": "https://pages.nist.gov/800-63-4/sp800-63b.html",
    },
    {
        "id": "cisa",
        "name": "CISA Use Strong Passwords",
        "url": "https://www.cisa.gov/secure-our-world/use-strong-passwords",
        "page": "https://www.cisa.gov/secure-our-world/use-strong-passwords",
    },
    {
        "id": "ncsc",
        "name": "NCSC Password Guidance",
        "url": "https://www.ncsc.gov.uk/collection/passwords/updating-your-approach",
        "page": "https://www.ncsc.gov.uk/collection/passwords/updating-your-approach",
    },
)

FALLBACK_RULES = {
    "nistMinSingleFactor": 15,
    "nistMinMfa": 8,
    "nistMinMaxLength": 64,
    "owaspMinSingleFactor": 15,
    "owaspMinMfa": 8,
    "owaspMinMaxLength": 64,
    "asvsMinLength": 8,
    "asvsRecommendedLength": 15,
    "asvsMinMaxLength": 64,
    "cisaMinLength": 16,
    "compositionRequired": False,
    "blocklistRequired": True,
    "allowUnicode": True,
    "allowSpaces": True,
    "storage": {
        "preferred": "Argon2id",
        "argon2MemoryKiB": 19456,
        "argon2Time": 2,
        "argon2Parallelism": 1,
        "scryptN": 2**17,
        "scryptR": 8,
        "scryptP": 1,
        "bcryptCost": 10,
        "pbkdf2Sha256": 600000,
        "pepperRecommended": True,
        "uniqueSaltRequired": True,
        "fastHashesUnsuitable": True,
    },
}

_lock = threading.Lock()
_cache = None
_refresh_started = False


class _HTMLText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        if data:
            self.parts.append(data)

    def text(self):
        return " ".join(self.parts)


def _now_iso():
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _cache_path():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    instance = os.path.join(root, "instance")
    try:
        os.makedirs(instance, exist_ok=True)
    except OSError:
        return None
    return os.path.join(instance, CACHE_NAME)


def _fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
    with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT) as response:
        raw = response.read()
        charset = response.headers.get_content_charset() or "utf-8"
        text = raw.decode(charset, "replace")
        if "<html" in text[:400].lower():
            parser = _HTMLText()
            parser.feed(text)
            return parser.text()
        return text


def _first_int(patterns, text, default):
    for pattern in patterns:
        match = re.search(pattern, text, re.IGNORECASE | re.DOTALL)
        if match:
            try:
                return int(match.group(1))
            except (TypeError, ValueError):
                continue
    return default


def _parse_nist(text, rules):
    rules["nistMinSingleFactor"] = _first_int(
        (
            r"single-factor authentication mechanism to be a minimum of\s+(\d+)\s+characters",
            r"minimum of\s+(\d+)\s+characters in length.{0,80}single-factor",
        ),
        text,
        rules["nistMinSingleFactor"],
    )
    mfa_match = re.search(
        r"multi-factor authentication.{0,160}minimum of\s+(eight|\d+)\s+characters",
        text,
        re.IGNORECASE | re.DOTALL,
    )
    if mfa_match:
        token = mfa_match.group(1).lower()
        rules["nistMinMfa"] = 8 if token == "eight" else int(token)
    else:
        rules["nistMinMfa"] = FALLBACK_RULES["nistMinMfa"]
    if int(rules["nistMinMfa"]) >= int(rules["nistMinSingleFactor"]):
        rules["nistMinMfa"] = FALLBACK_RULES["nistMinMfa"]
    rules["nistMinMaxLength"] = _first_int(
        (r"maximum password length of at least\s+(\d+)\s+characters",),
        text,
        rules["nistMinMaxLength"],
    )
    if re.search(r"SHALL NOT impose other composition rules", text, re.IGNORECASE):
        rules["compositionRequired"] = False
    if re.search(r"blocklist of commonly used, expected, or compromised", text, re.IGNORECASE):
        rules["blocklistRequired"] = True
    if re.search(r"SHOULD accept Unicode", text, re.IGNORECASE):
        rules["allowUnicode"] = True
    if re.search(r"space character in passwords", text, re.IGNORECASE):
        rules["allowSpaces"] = True


def _parse_owasp_auth(text, rules):
    rules["owaspMinSingleFactor"] = _first_int(
        (
            r"minimum of\s+(\d+)\s+characters if the password can be used on its own",
            r"Require a minimum of\s+(\d+)\s+characters",
        ),
        text,
        rules["owaspMinSingleFactor"],
    )
    rules["owaspMinMfa"] = _first_int(
        (r"minimum of\s+(\d+)\s+characters is acceptable only when the password is always used with another factor",),
        text,
        rules["owaspMinMfa"],
    )
    rules["owaspMinMaxLength"] = _first_int(
        (r"maximum length to at least\s+(\d+)\s+characters",),
        text,
        rules["owaspMinMaxLength"],
    )
    if re.search(r"no requirement for upper or lower case or numbers or special characters", text, re.IGNORECASE):
        rules["compositionRequired"] = False


def _parse_asvs(text, rules):
    rules["asvsMinLength"] = _first_int(
        (r"at least\s+(\d+)\s+characters in length",),
        text,
        rules["asvsMinLength"],
    )
    rules["asvsRecommendedLength"] = _first_int(
        (r"minimum of\s+(\d+)\s+characters is strongly recommended",),
        text,
        rules["asvsRecommendedLength"],
    )
    rules["asvsMinMaxLength"] = _first_int(
        (r"at least\s+(\d+)\s+characters are permitted",),
        text,
        rules["asvsMinMaxLength"],
    )


def _parse_cisa(text, rules):
    rules["cisaMinLength"] = _first_int(
        (
            r"at least\s+(\d+)\s+characters",
            r"(\d+)\s+characters.?longer is stronger",
        ),
        text,
        rules["cisaMinLength"],
    )


def _parse_storage(text, rules):
    storage = dict(rules["storage"])
    storage["argon2MemoryKiB"] = _first_int(
        (r"m=(\d+)\s+\(19 MiB\)", r"minimum configuration of\s+(\d+)\s+MiB"),
        text,
        storage["argon2MemoryKiB"],
    )
    if storage["argon2MemoryKiB"] < 1000:
        storage["argon2MemoryKiB"] = storage["argon2MemoryKiB"] * 1024
    storage["pbkdf2Sha256"] = _first_int(
        (r"PBKDF2-HMAC-SHA256:\s*([\d,]+)\s+iterations", r"work factor of\s+([\d,]+)\s+or more"),
        text.replace(",", ""),
        storage["pbkdf2Sha256"],
    )
    storage["bcryptCost"] = _first_int(
        (r"work factor of\s+(\d+)\s+or more", r"minimum of\s+(\d+)"),
        text,
        storage["bcryptCost"],
    )
    if re.search(r"pepper", text, re.IGNORECASE):
        storage["pepperRecommended"] = True
    if re.search(r"unique salt|unique, randomly generated string", text, re.IGNORECASE):
        storage["uniqueSaltRequired"] = True
    rules["storage"] = storage


def _fallback_snapshot(reason):
    return {
        "lastUpdated": _now_iso(),
        "source": "bundled",
        "refreshError": reason,
        "sources": [
            {
                "id": item["id"],
                "name": item["name"],
                "url": item["page"],
                "ok": False,
                "fetchedAt": None,
            }
            for item in SOURCES
        ],
        "rules": json.loads(json.dumps(FALLBACK_RULES)),
    }


def _load_disk():
    path = _cache_path()
    if not path or not os.path.isfile(path):
        return None
    try:
        with open(path, encoding="utf-8") as handle:
            data = json.load(handle)
        if isinstance(data, dict) and data.get("rules"):
            return data
    except (OSError, json.JSONDecodeError):
        return None
    return None


def _save_disk(payload):
    path = _cache_path()
    if not path:
        raise OSError("guidelines cache path is unavailable")
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2)
    os.replace(tmp, path)


def refresh_guidelines(force=False):
    global _cache
    with _lock:
        current = _cache or _load_disk()
        if current and not force:
            fetched = current.get("fetchedAtEpoch") or 0
            if time.time() - fetched < REFRESH_SECONDS and current.get("source") == "live":
                _cache = current
                return current

    rules = json.loads(json.dumps(FALLBACK_RULES))
    source_results = []
    live_ok = 0
    errors = []

    parsers = {
        "owasp-auth": _parse_owasp_auth,
        "owasp-storage": _parse_storage,
        "owasp-asvs": _parse_asvs,
        "nist": _parse_nist,
        "cisa": _parse_cisa,
        "ncsc": lambda text, parsed: None,
    }

    for item in SOURCES:
        fetched_at = _now_iso()
        try:
            text = _fetch(item["url"])
            parsers[item["id"]](text, rules)
            source_results.append({
                "id": item["id"],
                "name": item["name"],
                "url": item["page"],
                "ok": True,
                "fetchedAt": fetched_at,
            })
            live_ok += 1
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
            errors.append(f"{item['id']}: {exc}")
            source_results.append({
                "id": item["id"],
                "name": item["name"],
                "url": item["page"],
                "ok": False,
                "fetchedAt": None,
            })

    payload = {
        "lastUpdated": _now_iso(),
        "fetchedAtEpoch": time.time(),
        "source": "live" if live_ok else "bundled",
        "refreshError": "; ".join(errors) if errors and not live_ok else "",
        "sources": source_results,
        "rules": rules,
    }
    try:
        _save_disk(payload)
    except OSError:
        pass
    with _lock:
        _cache = payload
    return payload


def get_guidelines():
    global _cache
    with _lock:
        if _cache:
            current = _cache
        else:
            current = _load_disk()
            _cache = current
    if current:
        fetched = current.get("fetchedAtEpoch") or 0
        if time.time() - fetched >= REFRESH_SECONDS:
            start_guidelines_refresh()
        return current
    return refresh_guidelines(force=True)


def start_guidelines_refresh():
    global _refresh_started
    with _lock:
        if _refresh_started:
            return
        _refresh_started = True

    def loop():
        refresh_guidelines(force=True)
        while True:
            time.sleep(REFRESH_SECONDS)
            refresh_guidelines(force=True)

    worker = threading.Thread(target=loop, daemon=True)
    worker.start()
