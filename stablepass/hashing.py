"""Password hashing, strength, and character counts used by Generate and Check."""

from __future__ import annotations

import hashlib
import string

from .hash_lookup import HASH_TYPES, md4_hex, ntlm_hex


def passwordstrength(password):
    Uppercase = 0
    Lowercase = 0
    Symbol = 0
    Number = 0

    for c in password:
        if c in string.ascii_lowercase:
            Lowercase = 1
        if c in string.ascii_uppercase:
            Uppercase = 1
        if c in string.punctuation:
            Symbol = 1
        if c in string.digits:
            Number = 1

    if Lowercase == 1 and Uppercase == 1 and Symbol == 1 and Number == 1 and len(password) >= 15:
        return "Strong Password"
    if Lowercase == 1 and Uppercase == 1 and (Symbol == 1 or Number == 1) and len(password) >= 8:
        return "Medium Password"
    if (Lowercase == 1 or Uppercase == 1) and (Symbol == 1 or Number == 1) and len(password) >= 8:
        return "Bad Password"
    return "Very Bad Password"


def hashing(password):
    hashing_hashedvalues = []
    hashing_hashedvalues.append(hashlib.sha256(password.encode("utf-8")).hexdigest())
    hashing_hashedvalues.append(hashlib.md5(password.encode("utf-8")).hexdigest())
    hashing_hashedvalues.append(hashlib.sha1(password.encode("utf-8")).hexdigest())
    hashing_hashedvalues.append(hashlib.sha224(password.encode("utf-8")).hexdigest())
    hashing_hashedvalues.append(hashlib.sha384(password.encode("utf-8")).hexdigest())
    hashing_hashedvalues.append(hashlib.sha512(password.encode("utf-8")).hexdigest())
    hashing_hashedvalues.append(hashlib.blake2b(password.encode("utf-8")).hexdigest())
    hashing_hashedvalues.append(hashlib.blake2s(password.encode("utf-8")).hexdigest())
    hashing_hashedvalues.append(hashlib.sha3_224(password.encode("utf-8")).hexdigest())
    hashing_hashedvalues.append(hashlib.sha3_256(password.encode("utf-8")).hexdigest())
    hashing_hashedvalues.append(hashlib.sha3_384(password.encode("utf-8")).hexdigest())
    hashing_hashedvalues.append(hashlib.sha3_512(password.encode("utf-8")).hexdigest())
    return hashing_hashedvalues


def _digest(hash_id, encoded, password):
    if hash_id == "md4":
        return md4_hex(encoded)
    if hash_id == "ntlm":
        return ntlm_hex(password)
    hasher = getattr(hashlib, hash_id)
    return hasher(encoded).hexdigest()


def compute_hashes(password):
    encoded = password.encode("utf-8")
    return {item["id"]: _digest(item["id"], encoded, password) for item in HASH_TYPES}


def CharacterCount(password):
    passwordcharactersorder = []
    passwordcharacters = []
    Password_lowercaseCount = 0
    Password_uppercaseCount = 0
    Password_punctuationCount = 0
    Password_digitsCount = 0

    for c in password:
        if c in string.ascii_lowercase:
            Password_lowercaseCount += 1
            passwordcharactersorder.append("Lowercase")
        if c in string.ascii_uppercase:
            Password_uppercaseCount += 1
            passwordcharactersorder.append("Uppercase")
        if c in string.punctuation:
            Password_punctuationCount += 1
            passwordcharactersorder.append("Symbol")
        if c in string.digits:
            Password_digitsCount += 1
            passwordcharactersorder.append("Number")

    passwordcharacters.append(passwordcharactersorder)
    passwordcharacters.append(Password_lowercaseCount)
    passwordcharacters.append(Password_uppercaseCount)
    passwordcharacters.append(Password_punctuationCount)
    passwordcharacters.append(Password_digitsCount)
    return passwordcharacters
