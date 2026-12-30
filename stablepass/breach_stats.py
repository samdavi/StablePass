"""Live Have I Been Pwned catalogue totals for the News page.

The breaches endpoint is public and does not need an API key. Account
counts are summed per breach, so the same person can appear more than
once. These figures are not a count of unique passwords or people.
"""

from __future__ import annotations

import json
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

USER_AGENT = "StablePass/2.0 (password education; +https://github.com/samdavi/StablePass)"
REQUEST_TIMEOUT = 12
CACHE_SECONDS = 10 * 60
BREACHES_URL = "https://haveibeenpwned.com/api/v3/breaches"

_lock = threading.Lock()
_cache = {"expires": 0.0, "payload": None}
_catalogue_lock = threading.Lock()
_catalogue_cache = {"expires": 0.0, "breaches": None}


def _year_now():
    return datetime.now(timezone.utc).year


def _fetch_breaches():
    request = urllib.request.Request(
        BREACHES_URL,
        headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT) as response:
        return json.loads(response.read().decode("utf-8"))


def get_breach_catalogue():
    """Return the public HIBP breach catalogue, using a short shared cache."""
    now = time.time()
    with _catalogue_lock:
        cached = _catalogue_cache["breaches"]
        if cached is not None and now < _catalogue_cache["expires"]:
            return cached

    breaches = _fetch_breaches()
    if not isinstance(breaches, list):
        raise ValueError("Unexpected Have I Been Pwned catalogue")

    with _catalogue_lock:
        _catalogue_cache["breaches"] = breaches
        _catalogue_cache["expires"] = time.time() + CACHE_SECONDS
    return breaches


def _summarise(breaches, year):
    year_prefix = str(year)
    added = [item for item in breaches if str(item.get("AddedDate") or "").startswith(year_prefix)]
    occurred = [item for item in breaches if str(item.get("BreachDate") or "").startswith(year_prefix)]
    password_breaches = [
        item for item in breaches if "Passwords" in (item.get("DataClasses") or [])
    ]
    password_added = [
        item for item in added if "Passwords" in (item.get("DataClasses") or [])
    ]

    def total(items):
        return int(sum(int(item.get("PwnCount") or 0) for item in items))

    latest = None
    dated = [item for item in breaches if item.get("AddedDate")]
    if dated:
        newest = max(dated, key=lambda item: item.get("AddedDate") or "")
        latest = {
            "name": newest.get("Title") or newest.get("Name"),
            "addedDate": newest.get("AddedDate"),
            "pwnCount": int(newest.get("PwnCount") or 0),
        }

    return {
        "live": True,
        "source": "Have I Been Pwned",
        "sourceUrl": "https://haveibeenpwned.com/",
        "apiUrl": BREACHES_URL,
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "year": year,
        "catalogueBreaches": len(breaches),
        "catalogueAccounts": total(breaches),
        "passwordBreaches": len(password_breaches),
        "passwordBreachAccounts": total(password_breaches),
        "addedThisYear": len(added),
        "addedThisYearAccounts": total(added),
        "occurredThisYear": len(occurred),
        "occurredThisYearAccounts": total(occurred),
        "passwordBreachesAddedThisYear": len(password_added),
        "passwordBreachAccountsAddedThisYear": total(password_added),
        "latest": latest,
        "note": (
            "Have I Been Pwned counts accounts loaded into each breach. "
            "Summing those counts is not a number of unique people or unique passwords."
        ),
    }


def get_breach_stats():
    now = time.time()
    with _lock:
        cached = _cache["payload"]
        if cached and now < _cache["expires"]:
            return cached

    try:
        payload = _summarise(get_breach_catalogue(), _year_now())
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, ValueError, OSError) as error:
        with _lock:
            if _cache["payload"]:
                stale = dict(_cache["payload"])
                stale["stale"] = True
                stale["error"] = str(error)
                return stale
        return {
            "live": False,
            "source": "Have I Been Pwned",
            "sourceUrl": "https://haveibeenpwned.com/",
            "apiUrl": BREACHES_URL,
            "error": "The live Have I Been Pwned catalogue could not be loaded.",
        }

    with _lock:
        _cache["payload"] = payload
        _cache["expires"] = time.time() + CACHE_SECONDS
    return payload
