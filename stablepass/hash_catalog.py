"""Public hash-type list used when building lookup JSON and labels.

HASH_TYPES lives in hash_lookup.py. This module only derives JSON field
names so Generate/Check responses can loop instead of repeating each hash.
"""

from __future__ import annotations

from .hash_lookup import HASH_TYPES


def json_hash_field(hash_id):
    return f"{hash_id.upper()}Hash"


HASH_JSON_FIELDS = tuple(
    {
        "id": item["id"],
        "label": item["label"],
        "json": json_hash_field(item["id"]),
        "common": item["common"],
    }
    for item in HASH_TYPES
)
