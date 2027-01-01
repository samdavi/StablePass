"""Online hash lookups used by StablePass.

Search That Hash is unmaintained and its hosted lookup API no longer returns
usable results. This module checks the same kind of public sources directly:
Have I Been Pwned, Weakpass, Gromweb, HashDecryption, CrackCrypt, and NTLM.PW.
Timeouts, rate limits, and dead sites are skipped.
"""

from __future__ import annotations

import hashlib
import json
import queue
import re
import ssl
import struct
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

USER_AGENT = "StablePass/2.0 (password leak checker; +https://github.com/samdavi/StablePass)"
REQUEST_TIMEOUT = 4
HASHDECRYPTION_TIMEOUT = 3
LOOKUP_WORKERS = 6
SSL_CONTEXT = ssl.create_default_context()
_cancel_state = threading.local()
_request_opts = threading.local()
HOST_LEVEL_SKIP_REASONS = {"timed out", "unavailable", "rate limited"}
HOST_LEVEL_SITES = {"hashdecryption", "crackcrypt", "ntlmpw"}
_crackcrypt_lock = threading.Lock()
_crackcrypt_last = 0.0


class LookupCancelled(BaseException):
    """Raised when the visitor stops a lookup or leaves the page."""


def bind_lookup_cancel(event):
    _cancel_state.event = event


def clear_lookup_cancel():
    _cancel_state.event = None


def lookup_cancelled():
    event = getattr(_cancel_state, "event", None)
    return bool(event is not None and event.is_set())


def raise_if_cancelled():
    if lookup_cancelled():
        raise LookupCancelled()

HASH_TYPES = (
    {"id": "md5", "label": "MD5", "common": True},
    {"id": "sha1", "label": "SHA-1", "common": True},
    {"id": "sha256", "label": "SHA-256", "common": True},
    {"id": "sha512", "label": "SHA-512", "common": True},
    {"id": "ntlm", "label": "NTLM", "common": True},
    {"id": "md4", "label": "MD4", "common": False},
    {"id": "sha224", "label": "SHA-224", "common": False},
    {"id": "sha384", "label": "SHA-384", "common": False},
    {"id": "sha3_224", "label": "SHA3-224", "common": False},
    {"id": "sha3_256", "label": "SHA3-256", "common": False},
    {"id": "sha3_384", "label": "SHA3-384", "common": False},
    {"id": "sha3_512", "label": "SHA3-512", "common": False},
    {"id": "blake2s", "label": "BLAKE2s", "common": False},
    {"id": "blake2b", "label": "BLAKE2b", "common": False},
)

HASH_TYPE_IDS = {item["id"] for item in HASH_TYPES}
COMMON_HASH_TYPES = [item["id"] for item in HASH_TYPES if item["common"]]
ALL_HASH_TYPES = [item["id"] for item in HASH_TYPES]
HASH_LABELS = {item["id"]: item["label"] for item in HASH_TYPES}


def _md4(message: bytes) -> bytes:
    """RFC 1320 MD4. Python's hashlib does not expose MD4 on current OpenSSL."""

    def left_rotate(value, bits):
        value &= 0xFFFFFFFF
        return ((value << bits) | (value >> (32 - bits))) & 0xFFFFFFFF

    def f(x, y, z):
        return (x & y) | (~x & z)

    def g(x, y, z):
        return (x & y) | (x & z) | (y & z)

    def h(x, y, z):
        return x ^ y ^ z

    original_length = len(message)
    padded = message + b"\x80"
    padded += b"\x00" * ((55 - original_length) % 64)
    padded += struct.pack("<Q", original_length * 8)

    a0, b0, c0, d0 = 0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476
    for offset in range(0, len(padded), 64):
        words = list(struct.unpack("<16I", padded[offset:offset + 64]))
        a, b, c, d = a0, b0, c0, d0
        shifts = (3, 7, 11, 19)
        for index in range(16):
            k = index
            s = shifts[index % 4]
            a = left_rotate(a + f(b, c, d) + words[k], s)
            a, b, c, d = d, a, b, c
        order = (0, 4, 8, 12, 1, 5, 9, 13, 2, 6, 10, 14, 3, 7, 11, 15)
        shifts = (3, 5, 9, 13)
        for index, k in enumerate(order):
            s = shifts[index % 4]
            a = left_rotate(a + g(b, c, d) + words[k] + 0x5A827999, s)
            a, b, c, d = d, a, b, c
        order = (0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15)
        shifts = (3, 9, 11, 15)
        for index, k in enumerate(order):
            s = shifts[index % 4]
            a = left_rotate(a + h(b, c, d) + words[k] + 0x6ED9EBA1, s)
            a, b, c, d = d, a, b, c
        a0 = (a0 + a) & 0xFFFFFFFF
        b0 = (b0 + b) & 0xFFFFFFFF
        c0 = (c0 + c) & 0xFFFFFFFF
        d0 = (d0 + d) & 0xFFFFFFFF
    return struct.pack("<4I", a0, b0, c0, d0)


def md4_hex(data: bytes) -> str:
    return _md4(data).hex()


def ntlm_hex(password: str) -> str:
    return md4_hex(password.encode("utf-16le"))


def _perform_request(url, data=None, headers=None, timeout=REQUEST_TIMEOUT, method=None):
    merged = {"User-Agent": USER_AGENT, "Accept": "*/*"}
    if headers:
        merged.update(headers)
    request = urllib.request.Request(url, data=data, headers=merged, method=method)
    try:
        with urllib.request.urlopen(request, timeout=timeout, context=SSL_CONTEXT) as response:
            body = response.read().decode("utf-8", "replace")
            return response.status, body
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", "replace") if exc.fp else ""
        return exc.code, body
    except Exception as exc:
        return None, f"{type(exc).__name__}: {exc}"


def _request_once(url, data=None, headers=None, timeout=REQUEST_TIMEOUT, method=None):
    raise_if_cancelled()
    outcome = {}

    def worker():
        outcome["value"] = _perform_request(url, data=data, headers=headers, timeout=timeout, method=method)

    thread = threading.Thread(target=worker, daemon=True)
    thread.start()
    while thread.is_alive():
        if lookup_cancelled():
            raise LookupCancelled()
        thread.join(0.1)
    return outcome["value"]


def _is_timeout(status, body):
    if status is not None:
        return False
    text = (body or "").lower()
    return "timed out" in text or "timeout" in text


def _request(url, data=None, headers=None, timeout=None, method=None, retry=None):
    timeout = REQUEST_TIMEOUT if timeout is None else timeout
    if timeout == REQUEST_TIMEOUT:
        timeout = getattr(_request_opts, "timeout", REQUEST_TIMEOUT)
    if retry is None:
        retry = getattr(_request_opts, "retry", True)
    status, body = _request_once(url, data=data, headers=headers, timeout=timeout, method=method)
    if retry and _is_timeout(status, body) and not lookup_cancelled():
        status, body = _request_once(url, data=data, headers=headers, timeout=timeout, method=method)
    return status, body


def skip_reason(status, body):
    text = (body or "").lower()
    if status is None:
        if "timed out" in text or "timeout" in text:
            return "timed out"
        if "rate" in text:
            return "rate limited"
        return "unavailable"
    if status == 429 or "too many" in text or "rate limit" in text:
        return "rate limited"
    if status in (401, 403, 404, 408, 500, 502, 503, 504):
        return "unavailable"
    return f"lookup failed ({status})"


def _result(site, hash_id, status, detail, plaintext=None):
    payload = {
        "site_id": site["id"],
        "site": site["name"],
        "hash_id": hash_id,
        "hash_type": HASH_LABELS[hash_id],
        "status": status,
        "detail": detail,
    }
    if plaintext is not None:
        payload["plaintext"] = plaintext
    return payload


def _found(site, hash_id, detail, plaintext=None):
    return _result(site, hash_id, "found", detail, plaintext)


def _clear(site, hash_id, detail="No match"):
    return _result(site, hash_id, "not_found", detail)


def _skipped(site, hash_id, detail):
    return _result(site, hash_id, "skipped", detail)


def digest_plaintext(hash_id, plaintext):
    encoded = plaintext.encode("utf-8")
    if hash_id == "md5":
        return hashlib.md5(encoded).hexdigest()
    if hash_id == "sha1":
        return hashlib.sha1(encoded).hexdigest()
    if hash_id == "sha224":
        return hashlib.sha224(encoded).hexdigest()
    if hash_id == "sha256":
        return hashlib.sha256(encoded).hexdigest()
    if hash_id == "sha384":
        return hashlib.sha384(encoded).hexdigest()
    if hash_id == "sha512":
        return hashlib.sha512(encoded).hexdigest()
    if hash_id == "sha3_224":
        return hashlib.sha3_224(encoded).hexdigest()
    if hash_id == "sha3_256":
        return hashlib.sha3_256(encoded).hexdigest()
    if hash_id == "sha3_384":
        return hashlib.sha3_384(encoded).hexdigest()
    if hash_id == "sha3_512":
        return hashlib.sha3_512(encoded).hexdigest()
    if hash_id == "blake2s":
        return hashlib.blake2s(encoded).hexdigest()
    if hash_id == "blake2b":
        return hashlib.blake2b(encoded).hexdigest()
    if hash_id == "md4":
        return md4_hex(encoded)
    if hash_id == "ntlm":
        return ntlm_hex(plaintext)
    return None


def _found_reversed(site, hash_id, digest, plaintext):
    computed = digest_plaintext(hash_id, plaintext)
    if not computed or computed.lower() != str(digest).lower():
        return _skipped(site, hash_id, "unverified lookup result")
    return _found(site, hash_id, "Hash reversed to plaintext", plaintext=plaintext)


def lookup_hibp(site, hash_id, digest):
    value = digest.upper()
    prefix, suffix = value[:5], value[5:]
    url = f"https://api.pwnedpasswords.com/range/{prefix}"
    if hash_id == "ntlm":
        url = f"{url}?mode=ntlm"
    status, body = _request(url, headers={"Add-Padding": "true"})
    if status != 200:
        return _skipped(site, hash_id, skip_reason(status, body))
    for line in body.splitlines():
        parts = line.strip().split(":")
        if len(parts) == 2 and parts[0].upper() == suffix:
            try:
                count = int(parts[1])
            except ValueError:
                count = 0
            if count > 0:
                return _found(site, hash_id, f"Seen {count:,} times in leaked password data")
    return _clear(site, hash_id, "Not present in leaked password data")


def lookup_weakpass(site, hash_id, digest):
    status, body = _request(f"https://weakpass.com/api/v1/search/{digest}.json")
    if status == 404:
        return _clear(site, hash_id, "No match")
    if status == 500 and "invalid hash" in body.lower():
        return _skipped(site, hash_id, "hash type not supported by this site")
    if status != 200:
        return _skipped(site, hash_id, skip_reason(status, body))
    try:
        payload = json.loads(body) if body else {}
    except json.JSONDecodeError:
        return _skipped(site, hash_id, "invalid response")
    plaintext = payload.get("pass") if isinstance(payload, dict) else None
    if plaintext:
        return _found_reversed(site, hash_id, digest, plaintext)
    return _clear(site, hash_id, "No match")


def lookup_gromweb(site, hash_id, digest):
    if hash_id == "md5":
        url = f"https://md5.gromweb.com/?md5={urllib.parse.quote(digest)}"
    else:
        url = f"https://sha1.gromweb.com/?hash={urllib.parse.quote(digest)}"
    status, body = _request(url)
    if status != 200:
        return _skipped(site, hash_id, skip_reason(status, body))
    match = re.search(
        r"successfully reversed into the string\s*<a[^>]*>([^<]+)</a>",
        body,
        re.IGNORECASE,
    )
    if match:
        return _found_reversed(site, hash_id, digest, match.group(1).strip())
    return _clear(site, hash_id, "No match")


def lookup_hashdecryption(site, hash_id, digest):
    status, body = _request(
        f"https://hashdecryption.com/decrypt.php?str={urllib.parse.quote(digest)}&send=Submit"
    )
    if status is None:
        return _skipped(site, hash_id, skip_reason(status, body))
    if status != 200:
        return _skipped(site, hash_id, skip_reason(status, body))
    match = re.search(r"is <b>([^<]+)</b>", body, re.IGNORECASE)
    if match:
        return _found_reversed(site, hash_id, digest, match.group(1).strip())
    lowered = body.lower()
    if "not found in our database" in lowered:
        return _clear(site, hash_id, "No match")
    if "decrypted text" in lowered:
        return _clear(site, hash_id, "No plaintext returned")
    return _skipped(site, hash_id, "no usable result")


def _wait_for_crackcrypt():
    global _crackcrypt_last
    while True:
        raise_if_cancelled()
        with _crackcrypt_lock:
            now = time.monotonic()
            wait = 1.0 - (now - _crackcrypt_last)
            if wait <= 0:
                _crackcrypt_last = now
                return
        time.sleep(min(wait, 0.1))


def lookup_crackcrypt(site, hash_id, digest):
    _wait_for_crackcrypt()
    payload = json.dumps({"hash": digest, "alg": hash_id}).encode()
    status, body = _request(
        "https://crackcrypt.com/api/v1/lookup",
        data=payload,
        headers={"Content-Type": "application/json", "Accept": "application/json"},
        method="POST",
        retry=False,
    )
    if status == 429:
        return _skipped(site, hash_id, "rate limited")
    if status != 200:
        return _skipped(site, hash_id, skip_reason(status, body))
    try:
        data = json.loads(body) if body else {}
    except json.JSONDecodeError:
        return _skipped(site, hash_id, "invalid response")
    if not isinstance(data, dict):
        return _skipped(site, hash_id, "invalid response")
    if data.get("found") is True:
        plaintext = data.get("plaintext")
        if plaintext:
            return _found_reversed(site, hash_id, digest, str(plaintext))
        return _skipped(site, hash_id, "unverified lookup result")
    if data.get("found") is False:
        return _clear(site, hash_id, "No match")
    return _skipped(site, hash_id, "no usable result")


NTLM_PW_TYPES = {
    "ntlm": "nt",
    "md5": "md5",
    "sha256": "sha256",
}


def lookup_ntlmpw(site, hash_id, digest):
    kind = NTLM_PW_TYPES.get(hash_id)
    if not kind:
        return _skipped(site, hash_id, "hash type not supported by this site")
    status, body = _request(
        f"https://ntlm.pw/api/lookup/{kind}/{digest}",
        retry=False,
    )
    if status == 204:
        return _clear(site, hash_id, "No match")
    if status == 429:
        return _skipped(site, hash_id, "rate limited")
    if status != 200:
        return _skipped(site, hash_id, skip_reason(status, body))
    text = (body or "").strip()
    if not text:
        return _clear(site, hash_id, "No match")
    if text.startswith("[") and text.endswith("]"):
        return _skipped(site, hash_id, "no usable result")
    plaintext = text
    if ":" in text:
        returned_hash, _, rest = text.partition(":")
        if returned_hash.lower() == str(digest).lower():
            plaintext = rest
    return _found_reversed(site, hash_id, digest, plaintext)


LOOKUP_SITES = (
    {"id": "hibp", "name": "Have I Been Pwned", "hash_types": ("sha1", "ntlm"), "lookup": lookup_hibp},
    {"id": "weakpass", "name": "Weakpass", "hash_types": ("md5", "sha1", "sha256", "sha512", "ntlm"), "lookup": lookup_weakpass},
    {"id": "gromweb_md5", "name": "Gromweb MD5", "hash_types": ("md5",), "lookup": lookup_gromweb},
    {"id": "gromweb_sha1", "name": "Gromweb SHA-1", "hash_types": ("sha1",), "lookup": lookup_gromweb},
    {
        "id": "hashdecryption",
        "name": "HashDecryption",
        "hash_types": ("md5", "sha256", "md4"),
        "lookup": lookup_hashdecryption,
        "timeout": HASHDECRYPTION_TIMEOUT,
        "retry": False,
    },
    {
        "id": "crackcrypt",
        "name": "CrackCrypt",
        "hash_types": ("md5", "sha1", "ntlm", "sha256", "sha512"),
        "lookup": lookup_crackcrypt,
        "retry": False,
    },
    {
        "id": "ntlmpw",
        "name": "NTLM.PW",
        "hash_types": ("md5", "sha256", "ntlm"),
        "lookup": lookup_ntlmpw,
        "retry": False,
    },
)

LOOKUP_SITE_IDS = {site["id"] for site in LOOKUP_SITES}
ALL_LOOKUP_SITE_IDS = [site["id"] for site in LOOKUP_SITES]
LOOKUP_SITE_OPTIONS = tuple(
    {"id": site["id"], "name": site["name"], "hashTypes": list(site["hash_types"])}
    for site in LOOKUP_SITES
)


def resolve_hash_selection(mode, requested_ids):
    if mode == "all":
        return list(ALL_HASH_TYPES)
    if mode == "specific":
        return [item for item in requested_ids if item in HASH_TYPE_IDS]
    return list(COMMON_HASH_TYPES)


def resolve_site_selection(requested_ids):
    if requested_ids is None:
        return list(ALL_LOOKUP_SITE_IDS)
    selected = []
    seen = set()
    for site_id in requested_ids:
        if site_id in LOOKUP_SITE_IDS and site_id not in seen:
            selected.append(site_id)
            seen.add(site_id)
    return selected


def planned_checks(selected_hash_ids, selected_site_ids=None):
    checks = []
    selected = set(selected_hash_ids)
    allowed_sites = set(ALL_LOOKUP_SITE_IDS if selected_site_ids is None else selected_site_ids)
    for site in LOOKUP_SITES:
        if site["id"] not in allowed_sites:
            continue
        for hash_id in site["hash_types"]:
            if hash_id in selected:
                checks.append((site, hash_id))
    return checks


def summarize_checks(checks):
    matches = [item for item in checks if item["status"] == "found"]
    clears = [item for item in checks if item["status"] == "not_found"]
    skipped = [item for item in checks if item["status"] == "skipped"]
    if matches:
        outcome = "found"
    elif clears:
        outcome = "clear"
    else:
        outcome = "error"
    return {
        "outcome": outcome,
        "matches": matches,
        "sites": checks,
        "skipped": skipped,
        "sites_checked": len(checks),
        "sites_available": len(clears) + len(matches),
    }


def _site_groups(plan):
    groups = []
    by_id = {}
    for site, hash_id in plan:
        group = by_id.get(site["id"])
        if group is None:
            group = {"site": site, "hash_ids": []}
            by_id[site["id"]] = group
            groups.append(group)
        group["hash_ids"].append(hash_id)
    return groups


def _run_site_lookup(site, hash_id, digest):
    _request_opts.timeout = site.get("timeout", REQUEST_TIMEOUT)
    _request_opts.retry = site.get("retry", True)
    try:
        if not digest:
            return _skipped(site, hash_id, "hash was not computed")
        try:
            return site["lookup"](site, hash_id, digest)
        except LookupCancelled:
            raise
        except Exception as exc:
            return _skipped(site, hash_id, f"skipped after error ({type(exc).__name__})")
    finally:
        _request_opts.timeout = REQUEST_TIMEOUT
        _request_opts.retry = True


def _host_level_skip(site, result):
    if result["status"] != "skipped":
        return None
    detail = result.get("detail")
    if detail not in HOST_LEVEL_SKIP_REASONS:
        return None
    if site["id"] in HOST_LEVEL_SITES:
        return detail
    if detail in {"unavailable", "rate limited"}:
        return detail
    return None


def iter_lookups(hashes, selected_hash_ids, stop_on_match=False, selected_site_ids=None, site_health=None, max_seconds=None):
    checks_by_key = {}
    plan = planned_checks(selected_hash_ids, selected_site_ids)
    total = len(plan)
    if total == 0:
        yield {
            "event": "lookup_complete",
            "lookup": summarize_checks([]),
        }
        return

    plan_index = {(site["id"], hash_id): index for index, (site, hash_id) in enumerate(plan, start=1)}
    groups = _site_groups(plan)
    cancel_event = getattr(_cancel_state, "event", None)
    events = queue.Queue()
    stop_starting = threading.Event()
    health = site_health if site_health is not None else {}
    health_lock = threading.Lock()
    worker_limit = max(1, min(LOOKUP_WORKERS, len(groups)))
    pending_groups = list(groups)
    active = 0

    def remember_site(site_id, reason):
        if site_health is None or not reason:
            return
        with health_lock:
            health[site_id] = reason

    def cached_reason(site_id):
        with health_lock:
            return health.get(site_id)

    def run_group(site, hash_ids):
        bind_lookup_cancel(cancel_event)
        try:
            skip_rest = cached_reason(site["id"])
            site_results = []
            for hash_id in hash_ids:
                if lookup_cancelled():
                    return
                index = plan_index[(site["id"], hash_id)]
                label = HASH_LABELS[hash_id]
                if stop_on_match and stop_starting.is_set():
                    result = _skipped(site, hash_id, "stopped after first match")
                    site_results.append(result)
                    events.put(("result", result, index, False))
                    continue
                if skip_rest:
                    result = _skipped(site, hash_id, skip_rest)
                    site_results.append(result)
                    events.put(("result", result, index, False))
                    continue
                events.put(("start", site, hash_id, index))
                result = _run_site_lookup(site, hash_id, hashes.get(hash_id))
                site_results.append(result)
                events.put(("result", result, index, True))
                host_skip = _host_level_skip(site, result)
                if host_skip:
                    skip_rest = host_skip
                if stop_on_match and result["status"] == "found":
                    stop_starting.set()
            if site_results and all(item["status"] == "skipped" for item in site_results):
                reasons = {item.get("detail") for item in site_results}
                if len(reasons) == 1:
                    reason = next(iter(reasons))
                    if reason in HOST_LEVEL_SKIP_REASONS and (
                        site["id"] in HOST_LEVEL_SITES or reason != "timed out"
                    ):
                        remember_site(site["id"], reason)
        except LookupCancelled:
            events.put(("cancelled", None))
        finally:
            events.put(("group_done", site["id"]))
            clear_lookup_cancel()

    def start_available():
        nonlocal active
        started = 0
        while pending_groups and active < worker_limit:
            group = pending_groups.pop(0)
            thread = threading.Thread(
                target=run_group,
                args=(group["site"], group["hash_ids"]),
                daemon=True,
            )
            thread.start()
            active += 1
            started += 1
        return started

    start_available()
    finished_groups = 0
    cancelled = False
    deadline = (time.monotonic() + float(max_seconds)) if max_seconds else None
    timed_out = False
    while finished_groups < len(groups):
        if lookup_cancelled():
            cancelled = True
            raise LookupCancelled()
        if deadline is not None and time.monotonic() >= deadline:
            timed_out = True
            stop_starting.set()
            break
        try:
            item = events.get(timeout=0.1)
        except queue.Empty:
            continue
        kind = item[0]
        if kind == "start":
            _, site, hash_id, index = item
            yield {
                "event": "site_start",
                "site": site["name"],
                "site_id": site["id"],
                "hash_id": hash_id,
                "hash_type": HASH_LABELS[hash_id],
                "site_index": index,
                "site_total": total,
            }
        elif kind == "result":
            _, result, index, _started = item
            checks_by_key[(result["site_id"], result["hash_id"])] = result
            level = {"found": "fail", "not_found": "pass", "skipped": "skip"}.get(result["status"], "skip")
            verb = {"found": "FAIL", "not_found": "PASS", "skipped": "SKIP"}[result["status"]]
            yield {
                "event": "site_result",
                "level": level,
                "message": f"{verb} {result['site']} · {result['hash_type']} — {result['detail']}",
                **result,
                "site_index": index,
                "site_total": total,
            }
        elif kind == "cancelled":
            cancelled = True
        elif kind == "group_done":
            finished_groups += 1
            active -= 1
            if not cancelled:
                start_available()

    if cancelled or lookup_cancelled():
        raise LookupCancelled()

    checks = []
    for site, hash_id in plan:
        key = (site["id"], hash_id)
        if key in checks_by_key:
            checks.append(checks_by_key[key])
        elif timed_out:
            checks.append(_skipped(site, hash_id, "timed out"))
        elif stop_on_match:
            checks.append(_skipped(site, hash_id, "stopped after first match"))
        else:
            checks.append(_skipped(site, hash_id, "unavailable"))
    yield {"event": "lookup_complete", "lookup": summarize_checks(checks)}


def lookup_hashes(hashes, selected_hash_ids, stop_on_match=False, selected_site_ids=None, site_health=None, max_seconds=None):
    summary = None
    for event in iter_lookups(
        hashes,
        selected_hash_ids,
        stop_on_match=stop_on_match,
        selected_site_ids=selected_site_ids,
        site_health=site_health,
        max_seconds=max_seconds,
    ):
        if event["event"] == "lookup_complete":
            summary = event["lookup"]
    return summary
