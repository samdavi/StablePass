"""Local password analysis for the Analyze page.

This module never contacts rainbow-table or leak-lookup sites. It hashes,
measures, and compares the password with published guidance and a local
common-password list.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import math
import re
import string
import unicodedata

from .hash_lookup import HASH_TYPES
from .hashing import compute_hashes

MAX_PASSWORD_LENGTH = 256
MAX_SALT_LENGTH = 256
MAX_PEPPER_LENGTH = 256

COMMON_PASSWORDS = {
    "123456", "password", "123456789", "12345678", "12345", "1234567", "1234567890",
    "qwerty", "abc123", "111111", "123123", "admin", "letmein", "welcome", "monkey",
    "login", "princess", "qwertyuiop", "solo", "passw0rd", "starwars", "dragon",
    "master", "hello", "freedom", "whatever", "qazwsx", "trustno1", "654321",
    "jordan23", "harley", "password1", "password123", "iloveyou", "sunshine",
    "football", "baseball", "shadow", "superman", "michael", "jennifer", "hunter",
    "buster", "soccer", "batman", "andrew", "tigger", "charlie", "robert", "thomas",
    "hockey", "ranger", "daniel", "hannah", "maggie", "jessica", "michelle",
    "amanda", "summer", "ashley", "nicole", "chelsea", "biteme", "matthew",
    "access", "yankees", "987654321", "dallas", "austin", "thunder", "taylor",
    "matrix", "william", "corvette", "hello123", "secret", "ginger", "hammer",
    "silver", "222222", "internet", "samsung", "computer", "michelle1", "google",
    "liverpool", "justin", "cookie", "orange", "banana", "asdfgh", "asdfghjkl",
    "zxcvbnm", "pass", "test", "guest", "changeme", "root", "toor", "passw0rd!",
    "p@ssw0rd", "p@ssword", "qwerty123", "1q2w3e4r", "1qaz2wsx", "zaq12wsx",
    "admin123", "welcome1", "letmein1", "monkey123", "dragon123", "football1",
    "iloveyou1", "sunshine1", "princess1", "password!", "Password1", "Password123",
    "Password123!", "qwerty1", "abc123456", "000000", "121212", "112233", "123321",
    "666666", "7777777", "888888", "555555", "101010", "11111111", "1234",
    "12341234", "qwertyui", "lovely", "flower", "hottie", "loveme", "zaq1zaq1",
    "mustang", "access14", "ninja", "azerty", "solo123", "pokemon", "cheese",
    "pepper", "passpass", "password12", "password1234", "adminadmin", "default",
    "system", "oracle", "mysql", "postgres", "ubuntu", "linux", "windows",
    "stablepass", "correcthorsebatterystaple", "trustno1!", "welcome123",
}

KEYBOARD_ROWS = (
    "1234567890",
    "qwertyuiop",
    "asdfghjkl",
    "zxcvbnm",
    "qwertzuiop",
    "azertyuiop",
)

SEQUENCES = (
    string.ascii_lowercase,
    string.ascii_uppercase,
    string.digits,
    string.digits[::-1],
    string.ascii_lowercase[::-1],
)

def _clip(value, limit):
    text = "" if value is None else str(value)
    if len(text) > limit:
        raise ValueError("too_long")
    return text


def compute_fast_hashes(value):
    return compute_hashes(value)


def hash_rows(hashes):
    return [{"label": item["label"], "id": item["id"], "value": hashes[item["id"]]} for item in HASH_TYPES]


def _charset_size(password):
    size = 0
    if any(c in string.ascii_lowercase for c in password):
        size += 26
    if any(c in string.ascii_uppercase for c in password):
        size += 26
    if any(c in string.digits for c in password):
        size += 10
    if any(c in string.punctuation or c == " " for c in password):
        size += 33
    extras = [c for c in password if ord(c) > 127]
    if extras:
        size += max(100, len(set(extras)) * 10)
    return max(size, 1)


def _entropy_bits(password):
    if not password:
        return 0.0
    pool = _charset_size(password)
    raw = len(password) * math.log2(pool)
    unique_ratio = len(set(password)) / len(password)
    return round(raw * (0.55 + 0.45 * unique_ratio), 1)


def _contains_sequence(password, length=4):
    lowered = password.lower()
    for sequence in SEQUENCES:
        for index in range(len(sequence) - length + 1):
            chunk = sequence[index:index + length].lower()
            if chunk in lowered:
                return chunk
    return ""


def _contains_keyboard_walk(password, length=4):
    lowered = password.lower()
    for row in KEYBOARD_ROWS:
        for source in (row, row[::-1]):
            for index in range(len(source) - length + 1):
                chunk = source[index:index + length]
                if chunk in lowered:
                    return chunk
    return ""


def _repeated_run(password):
    match = re.search(r"(.)\1{2,}", password)
    return match.group(0) if match else ""


def _repeated_block(password):
    match = re.search(r"(.{2,8})\1{1,}", password)
    return match.group(0) if match else ""


def _looks_like_date(password):
    return bool(re.search(r"(19|20)\d{2}", password) or re.search(r"\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b", password))


def _character_layout(password):
    layout = []
    for char in password:
        if char.islower():
            layout.append("Lowercase")
        elif char.isupper():
            layout.append("Uppercase")
        elif char.isdigit():
            layout.append("Number")
        elif char.isspace():
            layout.append("Space")
        elif unicodedata.category(char).startswith("P") or char in string.punctuation:
            layout.append("Symbol")
        else:
            layout.append("Other")
    return layout


def _character_counts(password):
    counts = {
        "lowercase": 0,
        "uppercase": 0,
        "numbers": 0,
        "symbols": 0,
        "spaces": 0,
        "unicode": 0,
        "other": 0,
        "unique": len(set(password)),
        "length": len(password),
        "bytesUtf8": len(password.encode("utf-8")),
        "bytesUtf16": len(password.encode("utf-16le")),
    }
    for char in password:
        if char.islower() and char.isascii():
            counts["lowercase"] += 1
        elif char.isupper() and char.isascii():
            counts["uppercase"] += 1
        elif char.isdigit():
            counts["numbers"] += 1
        elif char.isspace():
            counts["spaces"] += 1
        elif char in string.punctuation:
            counts["symbols"] += 1
        elif ord(char) > 127:
            counts["unicode"] += 1
        else:
            counts["other"] += 1
    return counts


def _crack_times(entropy_bits):
    guesses = 2 ** max(entropy_bits, 0)

    def label(rate):
        seconds = guesses / rate / 2
        if seconds < 1:
            return "instantly"
        units = (
            (60, "seconds"),
            (60, "minutes"),
            (24, "hours"),
            (365, "days"),
            (100, "years"),
        )
        value = seconds
        name = "seconds"
        for step, next_name in units:
            if value < step:
                break
            value /= step
            name = next_name
        if name == "years" and value > 1000:
            return "centuries"
        rounded = int(value) if value >= 10 else round(value, 1)
        return f"about {rounded} {name}"

    return {
        "onlineThrottled": label(100 / 3600),
        "onlineUnthrottled": label(10),
        "offlineFastHash": label(1e10),
        "offlineSlowHash": label(1e4),
        "note": "These times are illustrative. Real cracking speed depends on the stored hash, hardware, and whether the password is already in a wordlist.",
    }


def _storage_hashes(password, salt, pepper, rules):
    storage = rules.get("storage") or {}
    salt_bytes = (salt or "stablepass-analyze-demo-salt").encode("utf-8")
    material = password + (pepper or "")
    pbkdf2_rounds = int(storage.get("pbkdf2Sha256") or 600000)
    pbkdf2_rounds = min(max(pbkdf2_rounds, 10000), 600000)
    pbkdf2 = hashlib.pbkdf2_hmac("sha256", material.encode("utf-8"), salt_bytes, pbkdf2_rounds, dklen=32)
    scrypt_n = 2**14
    scrypt = hashlib.scrypt(
        material.encode("utf-8"),
        salt=salt_bytes,
        n=scrypt_n,
        r=8,
        p=1,
        dklen=32,
    )
    result = {
        "saltUsed": salt or "stablepass-analyze-demo-salt",
        "saltWasGeneratedForDemo": not bool(salt),
        "pepperApplied": bool(pepper),
        "pbkdf2": {
            "algorithm": "PBKDF2-HMAC-SHA256",
            "iterations": pbkdf2_rounds,
            "hash": pbkdf2.hex(),
        },
        "scrypt": {
            "algorithm": "scrypt",
            "n": scrypt_n,
            "r": 8,
            "p": 1,
            "note": "This demo uses n=2^14 so the page stays responsive. OWASP recommends n=2^17 for stored passwords.",
            "hash": scrypt.hex(),
        },
    }
    try:
        from argon2 import PasswordHasher
        from argon2.low_level import Type

        hasher = PasswordHasher(
            time_cost=int(storage.get("argon2Time") or 2),
            memory_cost=int(storage.get("argon2MemoryKiB") or 19456),
            parallelism=int(storage.get("argon2Parallelism") or 1),
            hash_len=32,
            salt_len=16,
            type=Type.ID,
        )
        result["argon2id"] = {
            "algorithm": "Argon2id",
            "hash": hasher.hash(material, salt=salt_bytes[:16].ljust(16, b"0")),
        }
    except Exception:
        result["argon2id"] = {
            "algorithm": "Argon2id",
            "hash": "",
            "unavailable": True,
            "note": "Argon2id is recommended for password storage. Install argon2-cffi to compute a sample hash here.",
        }
    try:
        import bcrypt

        secret = material.encode("utf-8")[:72]
        result["bcrypt"] = {
            "algorithm": "bcrypt",
            "cost": int(storage.get("bcryptCost") or 10),
            "hash": bcrypt.hashpw(secret, bcrypt.gensalt(rounds=int(storage.get("bcryptCost") or 10))).decode("ascii"),
            "note": "bcrypt only uses the first 72 bytes of the password.",
        }
    except Exception:
        result["bcrypt"] = {
            "algorithm": "bcrypt",
            "hash": "",
            "unavailable": True,
            "note": "bcrypt is a legacy password-storage option. Install bcrypt to compute a sample hash here.",
        }
    return result


def _salt_pepper_hashes(password, salt, pepper):
    variants = []

    def add(label, value, key=None):
        hashes = compute_fast_hashes(value)
        item = {
            "label": label,
            "input": value if len(value) <= 80 else value[:77] + "...",
            "sha256": hashes["sha256"],
            "sha512": hashes["sha512"],
            "hashes": hash_rows(hashes),
        }
        if key is not None:
            item["hmacSha256"] = hmac.new(key.encode("utf-8"), password.encode("utf-8"), hashlib.sha256).hexdigest()
            item["hmacSha512"] = hmac.new(key.encode("utf-8"), password.encode("utf-8"), hashlib.sha512).hexdigest()
        variants.append(item)

    if salt:
        add("Password + salt", password + salt, key=salt)
        add("Salt + password", salt + password, key=salt)
    if pepper:
        add("Password + pepper", password + pepper, key=pepper)
        add("Pepper + password", pepper + password, key=pepper)
        digest = hashlib.sha256(password.encode("utf-8")).hexdigest()
        variants.append({
            "label": "HMAC-SHA256 of password hash, pepper as key",
            "input": "HMAC(pepper, SHA-256(password))",
            "sha256": hmac.new(pepper.encode("utf-8"), digest.encode("utf-8"), hashlib.sha256).hexdigest(),
            "sha512": hmac.new(pepper.encode("utf-8"), digest.encode("utf-8"), hashlib.sha512).hexdigest(),
            "hashes": [],
        })
    if salt and pepper:
        add("Password + salt + pepper", password + salt + pepper, key=pepper)
        add("Pepper + password + salt", pepper + password + salt, key=salt)
    return variants


def _compliance(password, counts, findings, rules):
    length = counts["length"]
    checks = []

    def add(source, rule, passed, detail, url):
        checks.append({
            "source": source,
            "rule": rule,
            "passed": passed,
            "detail": detail,
            "url": url,
        })

    nist_single = int(rules.get("nistMinSingleFactor") or 15)
    nist_mfa = int(rules.get("nistMinMfa") or 8)
    owasp_single = int(rules.get("owaspMinSingleFactor") or 15)
    asvs_min = int(rules.get("asvsMinLength") or 8)
    asvs_rec = int(rules.get("asvsRecommendedLength") or 15)
    cisa_min = int(rules.get("cisaMinLength") or 16)

    add(
        "NIST SP 800-63B-4",
        f"At least {nist_single} characters when the password is used on its own",
        length >= nist_single,
        f"This password is {length} characters.",
        "https://pages.nist.gov/800-63-4/sp800-63b.html",
    )
    add(
        "NIST SP 800-63B-4",
        f"At least {nist_mfa} characters when the password is used only with multi-factor authentication",
        length >= nist_mfa,
        f"This password is {length} characters.",
        "https://pages.nist.gov/800-63-4/sp800-63b.html",
    )
    add(
        "NIST SP 800-63B-4",
        "Must not be a common, expected, or compromised password",
        not findings["commonPassword"],
        "Checked against a local common-password list. Use Check to search public leak sources.",
        "https://pages.nist.gov/800-63-4/sp800-63b.html",
    )
    add(
        "NIST SP 800-63B-4",
        "Composition rules are not required",
        True,
        "NIST does not require uppercase, lowercase, numbers, or symbols. Length and blocklists matter more.",
        "https://pages.nist.gov/800-63-4/sp800-63b.html",
    )
    add(
        "OWASP Authentication Cheat Sheet",
        f"At least {owasp_single} characters if the password can be used on its own",
        length >= owasp_single,
        f"This password is {length} characters.",
        "https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html",
    )
    add(
        "OWASP ASVS 5.0",
        f"At least {asvs_min} characters, with {asvs_rec} strongly recommended",
        length >= asvs_rec,
        f"ASVS L1 minimum is {asvs_min}. This password is {length} characters.",
        "https://github.com/OWASP/ASVS/blob/master/5.0/en/0x15-V6-Authentication.md",
    )
    add(
        "CISA",
        f"At least {cisa_min} characters, random, and unique",
        length >= cisa_min and not findings["commonPassword"] and not findings["sequence"] and not findings["keyboardWalk"],
        "CISA asks for a long random password or a passphrase of unrelated words.",
        "https://www.cisa.gov/secure-our-world/use-strong-passwords",
    )
    add(
        "NCSC",
        "Prefer a long passphrase over short complex passwords",
        length >= 15 and (counts["spaces"] > 0 or length >= 16) and not findings["commonPassword"],
        "NCSC recommends three random words, or another long memorable password that is not commonly used.",
        "https://www.ncsc.gov.uk/collection/passwords",
    )
    return checks


def _recommendations(password, counts, findings, compliance, salt, pepper):
    tips = []
    failed = [item for item in compliance if not item["passed"]]
    if counts["length"] < 15:
        tips.append("Make the password at least 15 characters if it can be used on its own.")
    if counts["length"] < 16:
        tips.append("CISA recommends at least 16 characters, or a passphrase of several unrelated words.")
    if findings["commonPassword"]:
        tips.append("This password is on a common-password list. Choose something that is not widely used.")
    if findings["sequence"]:
        tips.append(f"Avoid simple sequences such as '{findings['sequence']}'.")
    if findings["keyboardWalk"]:
        tips.append(f"Avoid keyboard walks such as '{findings['keyboardWalk']}'.")
    if findings["repeated"]:
        tips.append("Avoid repeated characters or repeated blocks.")
    if findings["dateLike"]:
        tips.append("Avoid years, birthdays, and other dates that are easy to guess.")
    if counts["unique"] <= max(2, counts["length"] // 4) and counts["length"] > 0:
        tips.append("Use more variety. A long password made of only a few characters is easier to guess.")
    if counts["spaces"] == 0 and counts["length"] < 20:
        tips.append("A passphrase of unrelated words is easier to remember and can be very strong.")
    tips.append("Use a different password for every account, preferably from a password manager.")
    tips.append("Analyse does not search rainbow tables. Use Check if you want to know whether this password is already known online.")
    if salt:
        tips.append("A salt should be unique for every stored password and can be stored next to the hash.")
    else:
        tips.append("When a site stores this password, it should add a unique salt before hashing.")
    if pepper:
        tips.append("A pepper is a secret shared by the application. It should be stored separately from the password database.")
    else:
        tips.append("A pepper is optional extra protection. It helps only if the password database is stolen without the pepper.")
    tips.append("Store passwords with Argon2id, scrypt, or PBKDF2. Fast hashes such as MD5, SHA-1, and SHA-256 are not suitable for password storage.")
    if failed:
        tips.append("Replace this password if any compliance check failed and the password is used on a real account.")
    # Keep unique order
    seen = set()
    ordered = []
    for tip in tips:
        if tip not in seen:
            seen.add(tip)
            ordered.append(tip)
    return ordered


def _verdict(counts, findings, entropy_bits, compliance):
    nist_ok = all(
        item["passed"]
        for item in compliance
        if item["source"].startswith("NIST") and "MFA" not in item["rule"] and "Composition" not in item["rule"]
    )
    if findings["commonPassword"] or counts["length"] < 8 or entropy_bits < 28:
        return "Very Bad Password", False
    if findings["sequence"] or findings["keyboardWalk"] or findings["repeated"] or counts["length"] < 12 or entropy_bits < 40:
        return "Bad Password", False
    if not nist_ok or counts["length"] < 15 or entropy_bits < 60:
        return "Medium Password", False
    return "Strong Password", True


def analyze_password(password, salt="", pepper="", guidelines=None):
    password = _clip(password, MAX_PASSWORD_LENGTH)
    salt = _clip(salt, MAX_SALT_LENGTH)
    pepper = _clip(pepper, MAX_PEPPER_LENGTH)
    if not password:
        raise ValueError("empty")

    guidelines = guidelines or {}
    rules = guidelines.get("rules") or {}
    counts = _character_counts(password)
    findings = {
        "commonPassword": password.lower() in COMMON_PASSWORDS or password in COMMON_PASSWORDS,
        "sequence": _contains_sequence(password),
        "keyboardWalk": _contains_keyboard_walk(password),
        "repeated": _repeated_run(password) or _repeated_block(password),
        "dateLike": _looks_like_date(password),
        "leadingOrTrailingSpace": password[:1].isspace() or password[-1:].isspace(),
        "onlyDigits": password.isdigit(),
        "onlyLetters": password.isalpha(),
    }
    entropy_bits = _entropy_bits(password)
    hashes = compute_fast_hashes(password)
    compliance = _compliance(password, counts, findings, rules)
    strength, strong = _verdict(counts, findings, entropy_bits, compliance)
    recommendations = _recommendations(password, counts, findings, compliance, salt, pepper)

    return {
        "password": password,
        "salt": salt,
        "pepper": pepper,
        "passwordstrength": strength,
        "strong": strong,
        "entropyBits": entropy_bits,
        "charsetSize": _charset_size(password),
        "counts": counts,
        "layout": _character_layout(password),
        "findings": findings,
        "encodings": {
            "utf8Hex": password.encode("utf-8").hex(),
            "base64": base64.b64encode(password.encode("utf-8")).decode("ascii"),
            "unicodeCodePoints": [f"U+{ord(char):04X}" for char in password[:64]],
        },
        "hashes": hash_rows(hashes),
        "hashMap": hashes,
        "saltPepperHashes": _salt_pepper_hashes(password, salt, pepper),
        "storageHashes": _storage_hashes(password, salt, pepper, rules),
        "crackTimes": _crack_times(entropy_bits),
        "compliance": compliance,
        "recommendations": recommendations,
        "guidelines": {
            "lastUpdated": guidelines.get("lastUpdated"),
            "source": guidelines.get("source"),
            "sources": guidelines.get("sources") or [],
            "rules": rules,
        },
        "lookupPerformed": False,
        "lookupNote": "Analyse does not search rainbow tables or leak sites. Use Check for that.",
    }


def iter_analyze_password(password, salt="", pepper="", guidelines=None):
    """Yield analysis sections so the Analyze page can fill placeholders as results arrive."""
    password = _clip(password, MAX_PASSWORD_LENGTH)
    salt = _clip(salt, MAX_SALT_LENGTH)
    pepper = _clip(pepper, MAX_PEPPER_LENGTH)
    if not password:
        raise ValueError("empty")

    guidelines = guidelines or {}
    rules = guidelines.get("rules") or {}
    counts = _character_counts(password)
    findings = {
        "commonPassword": password.lower() in COMMON_PASSWORDS or password in COMMON_PASSWORDS,
        "sequence": _contains_sequence(password),
        "keyboardWalk": _contains_keyboard_walk(password),
        "repeated": _repeated_run(password) or _repeated_block(password),
        "dateLike": _looks_like_date(password),
        "leadingOrTrailingSpace": password[:1].isspace() or password[-1:].isspace(),
        "onlyDigits": password.isdigit(),
        "onlyLetters": password.isalpha(),
    }
    entropy_bits = _entropy_bits(password)
    hashes = compute_fast_hashes(password)
    compliance = _compliance(password, counts, findings, rules)
    strength, strong = _verdict(counts, findings, entropy_bits, compliance)
    recommendations = _recommendations(password, counts, findings, compliance, salt, pepper)
    guideline_payload = {
        "lastUpdated": guidelines.get("lastUpdated"),
        "source": guidelines.get("source"),
        "sources": guidelines.get("sources") or [],
        "rules": rules,
    }

    yield {
        "event": "overview",
        "password": password,
        "salt": salt,
        "pepper": pepper,
        "passwordstrength": strength,
        "strong": strong,
        "entropyBits": entropy_bits,
        "charsetSize": _charset_size(password),
        "counts": counts,
        "layout": _character_layout(password),
        "findings": findings,
        "encodings": {
            "utf8Hex": password.encode("utf-8").hex(),
            "base64": base64.b64encode(password.encode("utf-8")).decode("ascii"),
            "unicodeCodePoints": [f"U+{ord(char):04X}" for char in password[:64]],
        },
        "lookupPerformed": False,
        "lookupNote": "Analyse does not search rainbow tables or leak sites. Use Check for that.",
    }
    yield {"event": "hashes", "hashes": hash_rows(hashes), "hashMap": hashes}
    yield {"event": "salt_pepper", "saltPepperHashes": _salt_pepper_hashes(password, salt, pepper)}
    yield {"event": "compliance", "compliance": compliance, "guidelines": guideline_payload}
    yield {"event": "recommendations", "recommendations": recommendations}
    yield {"event": "crack_times", "crackTimes": _crack_times(entropy_bits)}
    yield {"event": "storage", "storageHashes": _storage_hashes(password, salt, pepper, rules)}
    complete = analyze_password(password, salt=salt, pepper=pepper, guidelines=guidelines)
    complete["event"] = "complete"
    yield complete
