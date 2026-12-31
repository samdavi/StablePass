"""Interactive password-hacking learning game routes."""

from __future__ import annotations

import hashlib
import re

from flask import jsonify, request

from ..hash_lookup import HASH_LABELS, _md4, lookup_hashes
from ..password_patterns import COMMON_PASSWORDS

HEX_RE = re.compile(r"^[0-9a-f]+$")
REVERSE_SITES = ("weakpass", "gromweb_md5", "gromweb_sha1", "hashdecryption", "crackcrypt", "ntlmpw")

_LOCAL_LOOKUP: dict[str, dict[str, str]] | None = None


def _ntlm_hex(word: str) -> str:
    return _md4(word.encode("utf-16le")).hex()


def _get_local_lookup() -> dict[str, dict[str, str]]:
    """Build a fast in-memory reverse map for common leaked passwords."""
    global _LOCAL_LOOKUP
    if _LOCAL_LOOKUP is not None:
        return _LOCAL_LOOKUP
    tables: dict[str, dict[str, str]] = {"md5": {}, "sha1": {}, "sha256": {}, "ntlm": {}}
    extras = (
        "password",
        "123456",
        "12345678",
        "123456789",
        "qwerty",
        "abc123",
        "letmein",
        "welcome",
        "admin",
        "iloveyou",
        "monkey",
        "dragon",
        "football",
        "baseball",
        "princess",
        "sunshine",
        "shadow",
        "master",
        "superman",
        "batman",
        "trustno1",
        "password1",
        "password123",
        "qwerty123",
        "welcome1",
        "changeme",
        "p@ssw0rd",
        "passw0rd",
        "hello",
        "secret",
        "liverpool",
        "chelsea",
        "arsenal",
        "manchester",
        "pokemon",
        "minecraft",
        "starwars",
        "chocolate",
        "coffee",
        "summer",
        "winter",
        "spring",
        "autumn",
        "rockyou",
    )
    words = list(extras) + [w for w in COMMON_PASSWORDS if isinstance(w, str) and len(w) <= 64]
    seen = set()
    for word in words:
        if word in seen:
            continue
        seen.add(word)
        raw = word.encode("utf-8", errors="ignore")
        md5_h = hashlib.md5(raw).hexdigest()
        sha1_h = hashlib.sha1(raw).hexdigest()
        sha256_h = hashlib.sha256(raw).hexdigest()
        ntlm_h = _ntlm_hex(word)
        tables["md5"].setdefault(md5_h, word)
        tables["sha1"].setdefault(sha1_h, word)
        tables["sha256"].setdefault(sha256_h, word)
        tables["ntlm"].setdefault(ntlm_h, word)
    _LOCAL_LOOKUP = tables
    return tables


def _infer_hash_types(digest: str, requested: str) -> list[str]:
    if requested in ("md5", "sha1", "sha256", "ntlm"):
        expected = {"md5": 32, "ntlm": 32, "sha1": 40, "sha256": 64}[requested]
        return [requested] if len(digest) == expected else []
    if len(digest) == 32:
        return ["md5", "ntlm"]
    if len(digest) == 40:
        return ["sha1"]
    if len(digest) == 64:
        return ["sha256"]
    return []


def register(app):
    @app.route("/api/game/reverse-hash", methods=["POST"])
    def game_reverse_hash():
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            data = request.form

        raw_hash = str(data.get("hash") or "").strip().lower()
        requested_type = str(data.get("hashType") or "").strip().lower()

        if not raw_hash or not HEX_RE.match(raw_hash):
            return jsonify({"error": "InvalidHash", "message": "Paste a valid hexadecimal MD5, SHA-1, SHA-256, or NTLM hash."}), 400

        candidate_types = _infer_hash_types(raw_hash, requested_type)
        if not candidate_types:
            return (
                jsonify(
                    {
                        "error": "UnsupportedHashLength",
                        "message": "Hash length should be 32 (MD5/NTLM), 40 (SHA-1), or 64 (SHA-256) hex characters.",
                    }
                ),
                400,
            )

        # 1. Instant local dictionary check
        local_tables = _get_local_lookup()
        for h_type in candidate_types:
            hit = local_tables.get(h_type, {}).get(raw_hash)
            if hit is not None:
                return jsonify(
                    {
                        "found": True,
                        "plaintext": hit,
                        "hashType": HASH_LABELS.get(h_type, h_type.upper()),
                        "source": "RockYou / Common Dictionary",
                    }
                )

        # 2. Live public rainbow-table reversal (reverse-hash sites only, excludes HIBP which doesn't return plaintext)
        hashes_payload = {h_type: raw_hash for h_type in candidate_types}
        summary = lookup_hashes(
            hashes_payload,
            candidate_types,
            stop_on_match=True,
            selected_site_ids=REVERSE_SITES,
        )
        if summary and summary.get("matches"):
            for match in summary["matches"]:
                plaintext = match.get("plaintext")
                if plaintext:
                    return jsonify(
                        {
                            "found": True,
                            "plaintext": plaintext,
                            "hashType": match.get("hash_type") or HASH_LABELS.get(candidate_types[0], "Hash"),
                            "source": match.get("site") or "Public Rainbow Table",
                        }
                    )

        return jsonify(
            {
                "found": False,
                "hashType": HASH_LABELS.get(candidate_types[0], candidate_types[0].upper()),
                "message": "Not found in our dictionary or public rainbow tables — either it's a strong password, or not in public tables yet!",
            }
        )
