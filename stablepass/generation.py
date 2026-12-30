"""Password candidate generation and leak-checked generation loop."""

from __future__ import annotations

import secrets
import string

from flask import request

from .config import MAX_GENERATION_ATTEMPTS, WEAK_PASSWORD_MESSAGE
from .hash_lookup import lookup_hashes
from .hashing import CharacterCount, compute_hashes


def parse_generation_request():
    PasswordLength = int(request.form["PasswordLength"])
    preferences = request.form.getlist("Passwordpreferences[]")
    PasswordCharactersAmount = request.form.getlist("PasswordCharactersAmount[]")
    if PasswordLength >= 8 and preferences:
        return PasswordLength, preferences, PasswordCharactersAmount
    return None


def generate_candidate(PasswordLength, preferences, PasswordCharactersAmount):
    passwordCharacters = []
    PasswordRequirementScore = 4

    if "Lowercase" in preferences:
        passwordCharacters += string.ascii_lowercase
    if "Uppercase" in preferences:
        passwordCharacters += string.ascii_uppercase
    if "Symbols" in preferences:
        passwordCharacters += string.punctuation
    if "Numbers" in preferences:
        passwordCharacters += string.digits

    PasswordRequirementsMet = False
    passwordGenerated = ""
    while PasswordRequirementsMet == False:
        passwordGenerated = "".join(secrets.choice(passwordCharacters) for i in range(PasswordLength))
        CharacterCount(passwordGenerated)

        PasswordRequirementCompareScore = 0
        counterforgeneratedloop = 0
        while counterforgeneratedloop < 4:
            if CharacterCount(passwordGenerated)[counterforgeneratedloop + 1] >= int(PasswordCharactersAmount[counterforgeneratedloop]):
                PasswordRequirementCompareScore += 1
            counterforgeneratedloop += 1

        if PasswordRequirementCompareScore == PasswordRequirementScore:
            PasswordRequirementsMet = True

    return passwordGenerated


def generate_password_until_clear(
    PasswordLength,
    preferences,
    PasswordCharactersAmount,
    selected_hash_ids,
    stop_on_match=True,
    selected_site_ids=None,
):
    attempts = []
    site_health = {}

    for attempt_number in range(1, MAX_GENERATION_ATTEMPTS + 1):
        passwordGenerated = generate_candidate(PasswordLength, preferences, PasswordCharactersAmount)
        lookup = lookup_hashes(
            compute_hashes(passwordGenerated),
            selected_hash_ids,
            stop_on_match=stop_on_match,
            selected_site_ids=selected_site_ids,
            site_health=site_health,
        )
        attempt_record = {
            "attempt": attempt_number,
            "password": passwordGenerated,
            "result": "pass" if lookup["outcome"] == "clear" else "fail",
            "outcome": lookup["outcome"],
            "matches": lookup["matches"],
            "sites": lookup["sites"],
        }
        attempts.append(attempt_record)

        if lookup["outcome"] == "error":
            return None, attempts, lookup
        if lookup["outcome"] == "clear":
            return passwordGenerated, attempts, lookup

    return None, attempts, {
        "outcome": "exhausted",
        "matches": [],
        "sites": [],
        "message": WEAK_PASSWORD_MESSAGE,
    }
