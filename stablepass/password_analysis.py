"""Local password analysis for the Analyze page.

This module never contacts rainbow-table or leak-lookup sites. It hashes,
measures, and compares the password with published guidance and our 7-pillar
local pattern & statistical engine.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import math
import string
import unicodedata

from .hash_lookup import HASH_TYPES
from .hashing import compute_hashes
from .password_patterns import evaluate_all_patterns

MAX_PASSWORD_LENGTH = 256
MAX_SALT_LENGTH = 256
MAX_PEPPER_LENGTH = 256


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


def _raw_entropy_bits(password):
    if not password:
        return 0.0
    pool = _charset_size(password)
    raw = len(password) * math.log2(pool)
    unique_ratio = len(set(password)) / len(password)
    return round(raw * (0.55 + 0.45 * unique_ratio), 1)


def _effective_entropy_bits(password, findings, check_groups):
    bits = _raw_entropy_bits(password)
    if findings["commonPasswordExact"]:
        return min(bits, 14.0)

    failed_ids = {
        check["id"]
        for group in check_groups
        for check in group["checks"]
        if not check["passed"]
    }

    # Penalize effective entropy smoothly based on detected structural/pattern weaknesses
    penalties = (
        ("commonPassword", 0.45),
        ("clichePhrase", 0.35),
        ("crossKeyboard", 0.45),
        ("reversedWord", 0.50),
        ("rot13Cipher", 0.50),
        ("shiftCipher", 0.50),
        ("disemvoweled", 0.55),
        ("seasonYear", 0.50),
        ("corporateMask", 0.55),
        ("keyboardWalk", 0.60),
        ("sequence", 0.65),
        ("repeatedOrPalindrome", 0.65),
        ("repeatedDigits", 0.65),
        ("defaultIt", 0.55),
        ("mathConstant", 0.65),
        ("hexPlaceholder", 0.55),
        ("compressibility", 0.65),
        ("lowUnique", 0.60),
        ("zeroInterleaving", 0.80),
        ("dateLike", 0.85),
        ("ngramNaturalness", 0.82),
    )
    for check_id, factor in penalties:
        if check_id in failed_ids:
            bits *= factor

    if findings["categories"]:
        longest_match = max(len(item["match"]) for item in findings["categories"])
        coverage = min(longest_match / max(len(password), 1), 1.0)
        bits *= max(0.35, 1.0 - 0.55 * coverage)

    return round(max(bits, 0.0), 1)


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
        "note": "These times are illustrative and penalized for detected patterns. Real cracking speed depends on the stored hash, hardware, and wordlists.",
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


def _compliance(password, counts, findings, rules, entropy_bits=0.0):
    length = counts["length"]
    has_alpha = (counts["lowercase"] + counts["uppercase"]) > 0
    has_numbers = counts["numbers"] > 0
    classes = sum(1 for key in ("lowercase", "uppercase", "numbers", "symbols") if counts[key] > 0)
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

    # 1. NIST SP 800-63B-4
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
        not findings["commonPassword"] and not findings["seasonYear"] and not findings["corporateMask"],
        (
            f"Matched predictable pattern '{findings['commonPasswordMatch'] or findings['seasonYear'] or 'Word123! mask'}'. Use Check to also search live leak sources."
            if (findings["commonPassword"] or findings["seasonYear"] or findings["corporateMask"])
            else "Cleared local common/RockYou patterns. Use Check to search live public leak sources."
        ),
        "https://pages.nist.gov/800-63-4/sp800-63b.html",
    )
    add(
        "NIST SP 800-63B-4",
        "Composition rules are not required",
        True,
        "NIST does not require uppercase, lowercase, numbers, or symbols. Length and blocklists matter more.",
        "https://pages.nist.gov/800-63-4/sp800-63b.html",
    )

    # 2. OWASP Authentication Cheat Sheet & ASVS 5.0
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

    # 3. CISA
    add(
        "CISA",
        f"At least {cisa_min} characters, random, and unique",
        length >= cisa_min and not findings["commonPassword"] and not findings["sequence"] and not findings["keyboardWalk"] and not findings["corporateMask"],
        "CISA asks for a long random password or a passphrase of unrelated words.",
        "https://www.cisa.gov/secure-our-world/use-strong-passwords",
    )

    # 4. UK NCSC
    add(
        "NCSC",
        "Prefer a long passphrase over short complex passwords",
        length >= 15 and (counts["spaces"] > 0 or length >= 16) and not findings["commonPassword"],
        "NCSC recommends three random words, or another long memorable password that is not commonly used.",
        "https://www.ncsc.gov.uk/collection/passwords",
    )

    # 5. PCI DSS v4.0.1 (Req. 8.3.6)
    add(
        "PCI DSS v4.0.1",
        "At least 12 characters in length (Req. 8.3.6)",
        length >= 12,
        f"This password is {length} characters. PCI DSS v4.0.1 mandates 12+ characters (or 8+ only if a system cannot support 12).",
        "https://www.pcisecuritystandards.org/document_library/",
    )
    add(
        "PCI DSS v4.0.1",
        "Contains both alphabetic and numeric characters",
        has_alpha and has_numbers,
        "Contains both letters and numbers." if (has_alpha and has_numbers) else "PCI DSS Req. 8.3.6 requires both alphabetic and numeric characters.",
        "https://www.pcisecuritystandards.org/document_library/",
    )
    add(
        "PCI DSS v4.0.1",
        "Not a common or easily guessed password",
        not findings["commonPassword"],
        "Cleared local common/leaked password patterns." if not findings["commonPassword"] else f"Matched common pattern '{findings['commonPasswordMatch']}'.",
        "https://www.pcisecuritystandards.org/document_library/",
    )

    # 6. ISO/IEC 27001:2022 & ISO 27002 (Control 5.17)
    add(
        "ISO/IEC 27001:2022",
        "Strong length (12+ characters) aligned with Control 5.17 authentication policy",
        length >= 12,
        f"This password is {length} characters. ISO 27002 Control 5.17 requires risk-appropriate length and strength.",
        "https://www.iso.org/standard/27001",
    )
    add(
        "ISO/IEC 27001:2022",
        "Free from dictionary, default, keyboard-walk, and policy-mask patterns",
        not findings["commonPassword"] and not findings["commonWordMatch"] and not findings["corporateMask"] and not findings["keyboardWalk"],
        (
            "Cleared common dictionary, default credential, walk, and mask checks."
            if (not findings["commonPassword"] and not findings["commonWordMatch"] and not findings["corporateMask"] and not findings["keyboardWalk"])
            else "Contains an easily guessable word, default credential, keyboard walk, or predictable mask."
        ),
        "https://www.iso.org/standard/27001",
    )

    # 7. SOC 2 (CC6.1 / CC6.2)
    add(
        "SOC 2 (CC6.1 / CC6.2)",
        "At least 12 characters with 3+ character classes (enterprise baseline)",
        length >= 12 and classes >= 3,
        f"Length {length} with {classes} of 4 character types (SOC 2 audits typically expect 12+ chars and 3+ types).",
        "https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2",
    )
    add(
        "SOC 2 (CC6.1 / CC6.2)",
        "Must not match known breached or corporate-mask passwords",
        not findings["commonPassword"] and not findings["corporateMask"],
        "Cleared local breach and corporate-mask patterns." if (not findings["commonPassword"] and not findings["corporateMask"]) else "Matched a common breach or Word123! corporate mask.",
        "https://www.aicpa-cima.com/topic/audit-assurance/audit-and-assurance-greater-than-soc-2",
    )

    # 8. HIPAA Security Rule (45 CFR §164.312)
    add(
        "HIPAA Security Rule",
        "At least 12 characters aligned with HHS / NIST SP 800-66 guidance",
        length >= 12,
        f"This password is {length} characters. Modern HIPAA technical safeguards align with 12–15+ character authentication.",
        "https://www.hhs.gov/hipaa/for-professionals/security/index.html",
    )
    add(
        "HIPAA Security Rule",
        "Free from common words, dates, seasonal rotations, or predictable masks",
        not findings["commonPassword"] and not findings["dateLike"] and not findings["corporateMask"] and not findings["seasonYear"],
        (
            "Cleared common, date, seasonal, and corporate-mask checks."
            if (not findings["commonPassword"] and not findings["dateLike"] and not findings["corporateMask"] and not findings["seasonYear"])
            else "Contains a common word, date, season+year rotation, or predictable mask."
        ),
        "https://www.hhs.gov/hipaa/for-professionals/security/index.html",
    )

    # 9. UK Cyber Essentials & Plus
    add(
        "UK Cyber Essentials",
        "At least 12 characters (15+ recommended when MFA is unavailable)",
        length >= 12,
        f"This password is {length} characters (Cyber Essentials requires 12+ chars with brute-force controls, or 15+ standalone).",
        "https://www.ncsc.gov.uk/cyberessentials/overview",
    )
    add(
        "UK Cyber Essentials",
        "Must reject common, sequential, and keyboard-walk passwords",
        not findings["commonPassword"] and not findings["keyboardWalk"] and not findings["sequence"],
        (
            "Cleared common blocklist, sequence, and keyboard-walk checks."
            if (not findings["commonPassword"] and not findings["keyboardWalk"] and not findings["sequence"])
            else "Matched a common password, sequence, or keyboard walk."
        ),
        "https://www.ncsc.gov.uk/cyberessentials/overview",
    )

    # 10. CIS Controls v8.1 (Control 5.2)
    add(
        "CIS Controls v8.1",
        "At least 14 characters for standalone accounts (Control 5.2)",
        length >= 14,
        f"This password is {length} characters. CIS Control 5.2 mandates 14+ chars without MFA (8+ with MFA).",
        "https://www.cisecurity.org/controls/v8",
    )
    add(
        "CIS Controls v8.1",
        "Unique and free from common, keyboard-walk, or policy-mask patterns",
        not findings["commonPassword"] and not findings["corporateMask"] and not findings["keyboardWalk"],
        (
            "Cleared common, walk, and mask checks."
            if (not findings["commonPassword"] and not findings["corporateMask"] and not findings["keyboardWalk"])
            else "Contains a common password, keyboard walk, or predictable mask."
        ),
        "https://www.cisecurity.org/controls/v8",
    )

    # 11. EU/UK GDPR (Art. 32) & NIS2 (Art. 21)
    add(
        "EU/UK GDPR & NIS2",
        "State-of-the-art strength (12+ characters and 60+ bits effective entropy)",
        length >= 12 and entropy_bits >= 60,
        f"Length {length} with {entropy_bits} bits effective entropy (target: 12+ chars and 60+ bits).",
        "https://eur-lex.europa.eu/eli/dir/2022/2555/oj",
    )
    add(
        "EU/UK GDPR & NIS2",
        "Free from compromised, seasonal, or corporate-mask credential patterns",
        not findings["commonPassword"] and not findings["corporateMask"] and not findings["seasonYear"],
        (
            "Cleared local compromise, seasonal, and corporate-mask checks."
            if (not findings["commonPassword"] and not findings["corporateMask"] and not findings["seasonYear"])
            else "Contains a compromised, seasonal, or predictable corporate-mask pattern."
        ),
        "https://eur-lex.europa.eu/eli/dir/2022/2555/oj",
    )

    # 12. BSI IT-Grundschutz & ANSSI
    add(
        "BSI & ANSSI",
        "High cryptographic entropy (12+ characters and 64+ bits effective entropy)",
        length >= 12 and entropy_bits >= 64,
        f"Length {length} with {entropy_bits} bits effective entropy (ANSSI/BSI recommend >= 64 bits for online/standard accounts).",
        "https://www.bsi.bund.de/EN/Themen/Verbraucherinnen-und-Verbraucher/Informationen-und-Empfehlungen/Cyber-Sicherheitsempfehlungen/Accountschutz/Sichere-Passwoerter-erstellen/sichere-passwoerter-erstellen_node.html",
    )
    add(
        "BSI & ANSSI",
        "At least 3 character classes (or 16+ char passphrase) without dictionary/walk weaknesses",
        (classes >= 3 or length >= 16) and not findings["commonPassword"] and not findings["keyboardWalk"],
        (
            f"{classes} character classes across {length} characters with no dictionary or walk weaknesses."
            if ((classes >= 3 or length >= 16) and not findings["commonPassword"] and not findings["keyboardWalk"])
            else "Needs 3+ character classes (or a 16+ char passphrase) and no common dictionary or keyboard-walk patterns."
        ),
        "https://cyber.gouv.fr/en/publications/recommendations-concerning-multifactor-authentication-and-passwords",
    )
    return checks


def _recommendations(password, counts, findings, check_groups, compliance):
    tips = []
    failed_compliance = [item for item in compliance if not item["passed"]]
    if counts["length"] < 15:
        tips.append("Make the password at least 15 characters if it can be used on its own.")
    if counts["length"] < 16:
        tips.append("CISA recommends at least 16 characters, or a passphrase of several unrelated words.")
    if findings["commonPassword"]:
        tips.append(
            f"Contains a widely leaked or common password pattern ('{findings['commonPasswordMatch']}'). Replace it with something random."
        )
    if findings["corporateMask"] or findings["seasonYear"]:
        tips.append("Avoid predictable policy-compliance masks like Season+Year+! (e.g. Winter2026!) — cracking rules test these first.")
    if findings["leetSpeak"]:
        tips.append("Symbol or number substitutions (like @ for a or 0 for o) are already in attacker wordlists and do not hide common words.")
    for group in check_groups:
        for check in group["checks"]:
            if not check["passed"] and check["id"] not in ("commonPassword", "corporateMask", "seasonYear", "leetSpeak"):
                tips.append(f"{check['label']}: {check['detail']}.")
                if len(tips) >= 8:
                    break
        if len(tips) >= 8:
            break
    tips.append("Use a different password for every account, preferably from a password manager.")
    tips.append("Analyse stays local and does not search live rainbow tables. Use Check to test against Have I Been Pwned and public leak sources.")
    if failed_compliance:
        tips.append("Replace this password if any compliance check failed and the password is used on a real account.")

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
    if findings["commonPasswordExact"] or counts["length"] < 8 or entropy_bits < 28:
        return "Very Bad Password", False
    if (
        findings["commonPassword"]
        or findings["sequence"]
        or findings["keyboardWalk"]
        or findings["repeated"]
        or findings["corporateMask"]
        or findings["seasonYear"]
        or counts["length"] < 12
        or entropy_bits < 40
    ):
        return "Bad Password", False
    if not nist_ok or counts["length"] < 15 or entropy_bits < 60:
        return "Medium Password", False
    return "Strong Password", True


def analyze_password(password, salt="", pepper="", guidelines=None, include_storage_hashes=True):
    password = _clip(password, MAX_PASSWORD_LENGTH)
    salt = _clip(salt, MAX_SALT_LENGTH)
    pepper = _clip(pepper, MAX_PEPPER_LENGTH)
    if not password:
        raise ValueError("empty")

    guidelines = guidelines or {}
    rules = guidelines.get("rules") or {}
    counts = _character_counts(password)
    findings, check_groups = evaluate_all_patterns(password)
    entropy_bits = _effective_entropy_bits(password, findings, check_groups)
    hashes = compute_fast_hashes(password)
    compliance = _compliance(password, counts, findings, rules, entropy_bits=entropy_bits)
    strength, strong = _verdict(counts, findings, entropy_bits, compliance)
    recommendations = _recommendations(password, counts, findings, check_groups, compliance)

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
        "checkGroups": check_groups,
        "encodings": {
            "utf8Hex": password.encode("utf-8").hex(),
            "base64": base64.b64encode(password.encode("utf-8")).decode("ascii"),
            "unicodeCodePoints": [f"U+{ord(char):04X}" for char in password[:64]],
        },
        "hashes": hash_rows(hashes),
        "hashMap": hashes,
        "saltPepperHashes": _salt_pepper_hashes(password, salt, pepper),
        "storageHashes": _storage_hashes(password, salt, pepper, rules) if include_storage_hashes else None,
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
    findings, check_groups = evaluate_all_patterns(password)
    entropy_bits = _effective_entropy_bits(password, findings, check_groups)
    hashes = compute_fast_hashes(password)
    compliance = _compliance(password, counts, findings, rules, entropy_bits=entropy_bits)
    strength, strong = _verdict(counts, findings, entropy_bits, compliance)
    recommendations = _recommendations(password, counts, findings, check_groups, compliance)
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
        "checkGroups": check_groups,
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
