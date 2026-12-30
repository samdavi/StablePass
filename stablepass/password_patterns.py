"""Comprehensive 7-pillar local password pattern & statistical analysis.

Runs 100% locally in a few milliseconds with zero network calls and minimal RAM.
Covers:
1. Structural & policy-compliance masks
2. Expanded keyboard & spatial patterns (QWERTY, shifted, vertical, numpad, non-QWERTY, shift-ciphers, T9)
3. Word mutations & cracking-rule tricks (reversed, doubled/mirrored, disemvoweled, affixes, SpongeBob case, text-speak, inflections, ROT13/Caesar)
4. Calendar, seasonal & personal number patterns
5. Contextual, service, default & geographic patterns
6. Cultural, linguistic & multi-word patterns
7. Mathematical, numeric & statistical checks (stepped progressions, constants, Shannon entropy, zlib compressibility, n-gram naturalness, hex placeholders, RockYou substring)
"""

from __future__ import annotations

import codecs
import math
import re
import string
import zlib
from collections import Counter

# ---------------------------------------------------------------------------
# Curated wordlists & pattern tables (lightweight, O(1)/fast scan)
# ---------------------------------------------------------------------------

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
    "123qwe", "qwe123", "qwer1234", "asdf1234", "zxcv1234", "1q2w3e", "1q2w3e4r5t",
    "q1w2e3r4", "a1b2c3d4", "abcd1234", "abc12345", "abcdef", "abcdefg", "abcdefgh",
    "00000000", "88888888", "999999", "99999999", "777777", "333333", "444444",
    "123654", "6543210", "159753", "147258369", "147258", "789456", "789456123",
    "987654", "321321", "131313", "696969", "420420", "0123456789", "1234qwer",
    "qwerty12", "qwerty1234", "iloveyou2", "iloveyou123", "iloveu", "babygirl",
    "angel1", "angel123", "sweetheart", "cutiepie", "butterfly", "chocolate",
    "strawberry", "rainbow", "unicorn", "diamond", "forever", "happiness",
    "aaron431", "rockyou", "myspace", "facebook", "instagram", "twitter", "snapchat",
    "tiktok", "youtube", "netflix", "spotify", "amazon", "apple123", "iphone",
    "android", "playstation", "xbox360", "minecraft", "fortnite", "roblox",
    "arsenal", "chelsea1", "liverpool1", "manutd", "barcelona", "realmadrid",
    "juventus", "rangers", "celtic", "everton", "tottenham", "newcastle", "leeds",
    "lakers", "cowboys", "steelers", "patriots", "packers", "dodgers", "ferrari",
    "porsche", "lamborghini", "mercedes", "yamaha", "camaro", "chicago", "newyork",
    "london", "paris", "tokyo", "berlin", "sydney", "dubai", "california", "florida",
    "england", "scotland", "ireland", "canada", "america", "christmas", "halloween",
    "birthday", "killer", "sniper", "assassin", "warrior", "phantom", "viper",
    "cobra", "tiger", "eagle", "falcon", "shark", "panther", "phoenix", "reaper",
    "qwerty!", "letmein!", "welcome!", "admin!", "test123", "test1234", "testing",
    "temp123", "temp1234", "changeme1", "changeme123", "qwertyuiop123", "zaq1xsw2",
    "1qazxsw2", "qazwsxedc", "wsxedc", "edcrfv", "rfvtgb", "tgbyhn", "yhnujm",
    "pass123", "pass1234", "passwd", "p@ss123", "p@ssword1", "p@ssword123",
    "pa$$word", "pa55word", "p4ssword", "p4ssw0rd", "0p9o8i7u", "poiuytrewq",
    "lkjhgfdsa", "mnbvcxz", "asdfgh123", "zxcvbn123", "qwerty01", "password01",
    "password2020", "password2021", "password2022", "password2023", "password2024",
    "password2025", "password2026", "welcome2024", "welcome2025", "welcome2026",
    "summer2024", "summer2025", "summer2026", "winter2024", "winter2025", "winter2026",
}

COMMON_SUBSTRINGS = tuple(
    sorted({w.lower() for w in COMMON_PASSWORDS if len(w) >= 5}, key=len, reverse=True)
)

# Core root dictionary for mutations (reversed, disemvoweled, Caesar/ROT13, shift-cipher, affixes, inflections)
CORE_DICTIONARY = {
    "password", "welcome", "admin", "login", "secret", "letmein", "master", "dragon",
    "monkey", "shadow", "sunshine", "princess", "football", "baseball", "soccer",
    "hockey", "freedom", "whatever", "hunter", "buster", "ranger", "summer", "winter",
    "spring", "autumn", "monday", "friday", "sunday", "hello", "world", "computer",
    "internet", "security", "system", "server", "manager", "network", "office",
    "school", "family", "mother", "father", "sister", "brother", "baby", "love",
    "angel", "flower", "rainbow", "unicorn", "diamond", "chocolate", "coffee",
    "banana", "orange", "apple", "cheese", "pizza", "silver", "golden", "purple",
    "green", "black", "white", "happy", "smile", "music", "guitar", "london",
    "paris", "tokyo", "arsenal", "chelsea", "liverpool", "batman", "superman",
    "pokemon", "minecraft", "matrix", "ninja", "killer", "warrior", "phantom",
    "tiger", "eagle", "falcon", "shark", "cookie", "pepper", "ginger", "bella",
    "charlie", "milo", "buddy", "rocky", "daisy", "lucy", "molly", "oscar",
    "default", "guest", "change", "testing", "backup", "router", "database",
}

# Precomputed mutation lookup tables
REVERSED_WORDS = {w[::-1]: w for w in CORE_DICTIONARY if len(w) >= 4}
DISEMVOWELED_WORDS = {
    re.sub(r"[aeiou]", "", w): w
    for w in CORE_DICTIONARY
    if len(re.sub(r"[aeiou]", "", w)) >= 4 and re.sub(r"[aeiou]", "", w) != w
}
ROT13_WORDS = {codecs.encode(w, "rot_13"): w for w in CORE_DICTIONARY if len(w) >= 5}

# QWERTY 1-key left/right shift cipher maps
_QWERTY_ROWS = ("qwertyuiop", "asdfghjkl", "zxcvbnm")
_SHIFT_RIGHT_MAP: dict[int, str] = {}
_SHIFT_LEFT_MAP: dict[int, str] = {}
for _row in _QWERTY_ROWS:
    for _i, _ch in enumerate(_row):
        if _i + 1 < len(_row):
            _SHIFT_RIGHT_MAP[ord(_ch)] = _row[_i + 1]
        if _i - 1 >= 0:
            _SHIFT_LEFT_MAP[ord(_ch)] = _row[_i - 1]

SHIFT_CIPHER_WORDS: dict[str, tuple[str, str]] = {}
for _w in CORE_DICTIONARY:
    if len(_w) >= 5:
        _r = _w.translate(_SHIFT_RIGHT_MAP)
        _l = _w.translate(_SHIFT_LEFT_MAP)
        if _r != _w:
            SHIFT_CIPHER_WORDS[_r] = (_w, "1 key right")
        if _l != _w:
            SHIFT_CIPHER_WORDS[_l] = (_w, "1 key left")

# Personal & cultural wordlists
FAMILY_WORDS = (
    "family", "mother", "father", "mummy", "daddy", "mommy", "sister", "brother",
    "daughter", "husband", "hubby", "wifey", "grandma", "grandpa", "nanny", "babygirl",
    "babyboy", "princess", "prince", "michael", "jennifer", "jessica", "michelle",
    "matthew", "andrew", "daniel", "hannah", "sophie", "thomas", "ashley", "nicole",
    "amanda", "joshua", "lauren", "robert", "william", "justin", "rachel", "rebecca",
    "stephen", "george", "oliver", "amelia", "olivia", "chloe", "megan", "sarah",
    "emily", "david", "james", "charlie", "katie", "emma", "sophia", "lucas", "noah",
    "liam", "grace", "jacob", "ethan", "aaron", "kevin", "brian", "jason", "ryan",
    "adam", "alex", "jack", "harry", "henry", "alice",
)

PET_WORDS = (
    "bella", "luna", "milo", "buddy", "rocky", "bailey", "cooper", "daisy", "lucy",
    "sadie", "molly", "lola", "teddy", "bobby", "oscar", "poppy", "rosie", "ruby",
    "buster", "tigger", "shadow", "ginger", "pepper", "cookie", "oreo", "simba",
    "nala", "felix", "fluffy", "coco", "zeus", "duke", "bear", "toby", "archie",
    "bruno", "ziggy", "puppy", "kitty", "doggy", "maggie", "harley", "marley",
    "jasper", "gizmo", "whiskers", "mittens", "dexter", "bentley", "rover", "fido",
    "patches", "smokey", "bandit", "baxter", "ollie", "winnie", "penny",
)

FANS_WORDS = (
    "arsenal", "chelsea", "liverpool", "manutd", "manchester", "tottenham", "spurs",
    "everton", "newcastle", "leeds", "celtic", "rangers", "barcelona", "barca",
    "realmadrid", "juventus", "bayern", "yankees", "lakers", "cowboys", "patriots",
    "packers", "steelers", "dodgers", "football", "soccer", "rugby", "cricket",
    "hockey", "baseball", "basketball", "starwars", "batman", "superman", "spiderman",
    "pokemon", "pikachu", "naruto", "minecraft", "fortnite", "roblox", "zelda",
    "mario", "hogwarts", "potter", "harrypotter", "marvel", "avengers", "matrix",
    "dragon", "ninja", "jordan", "messi", "ronaldo", "ferrari", "porsche", "mustang",
    "corvette", "lamborghini", "mercedes", "yamaha", "xbox", "playstation", "nintendo",
    "taylorswift", "beyonce", "starbucks", "gucci", "prada", "rolex", "tesla",
    "toyota", "honda", "chocolate", "pizza", "warcraft", "gandalf", "skywalker",
)

FANTASY_WORDS = (
    "iloveyou", "loveme", "kissme", "sweetheart", "sweetie", "hottie", "hotgirl",
    "hotboy", "lover", "sexy", "babe", "honey", "sugar", "money", "million", "billion",
    "diamond", "queen", "legend", "winner", "champion", "freedom", "dream", "magic",
    "heaven", "paradise", "devil", "demon", "viper", "killer", "hunter", "master",
    "secret", "forever", "sunshine", "rainbow", "flower", "butterfly", "unicorn",
    "goddess", "phantom", "warrior", "assassin", "sniper", "reaper", "phoenix",
    "awesome", "amazing", "perfect", "blessed", "happiness", "destiny", "infinity",
)

DEFAULT_IT_WORDS = (
    "admin", "root", "toor", "changeme", "welcome", "default", "guest", "temp123",
    "temp1234", "letmein", "passw0rd", "password", "testing123", "qwerty123", "passwd",
)

SITE_BRAND_WORDS = (
    "netflix", "google", "amazon", "facebook", "instagram", "twitter", "tiktok",
    "spotify", "paypal", "apple", "microsoft", "github", "discord", "reddit",
    "linkedin", "whatsapp", "icloud", "outlook", "gmail", "yahoo", "youtube",
    "barclays", "hsbc", "lloyds", "natwest", "monzo", "chase", "wellsfargo",
    "shopify", "stripe", "slack", "notion", "dropbox", "render", "cloudflare",
    "acmecorp", "banklogin", "stablepass",
)

TECH_DEVICE_WORDS = (
    "iphone", "macbook", "windows", "android", "wifi", "router", "cisco", "backup",
    "server", "localhost", "database", "docker", "linux", "ubuntu", "firewall",
    "laptop", "desktop", "printer", "network", "oracle", "mysql", "postgres",
    "samsung", "huawei", "pixel", "ipad", "airpods", "bluetooth",
)

GEO_WORDS = (
    "london", "paris", "tokyo", "berlin", "sydney", "dubai", "chicago", "newyork",
    "dallas", "austin", "boston", "seattle", "miami", "toronto", "dublin", "madrid",
    "rome", "amsterdam", "bristol", "manchester", "birmingham", "glasgow", "edinburgh",
    "bournemouth", "california", "florida", "texas", "england", "scotland", "ireland",
    "wales", "canada", "america", "france", "germany", "spain", "italy", "japan",
    "highstreet", "mainstreet", "oakroad", "parkavenue", "churchlane",
)

CLICHE_PASSPHRASES = (
    "correcthorsebatterystaple", "tobeornottobe", "maytheforcebewithyou",
    "iloveyou", "trustno1", "opensesame", "idontknow", "ihatepasswords",
    "nothingtoseehere", "letitgo", "hakunamatata", "carpediem", "youonlyliveonce",
    "liveandletlive", "allworkandnoplay", "justdoit", "hellothere", "winteriscoming",
)

INITIALISMS = (
    "ttyl", "rofl", "lmao", "lmfao", "asap", "ymca", "fomo", "goat", "yolo",
    "smh", "idk", "wtf", "omg", "tbh", "ngl", "brb", "afk", "ggwp", "irl", "fyi",
)

CROSS_KEYBOARD_FOREIGN = {
    "ghbdtn": "привет (Russian on QWERTY)",
    "gfhjkm": "пароль (Russian on QWERTY)",
    "rjhjkm": "король (Russian on QWERTY)",
    "cjkywt": "солнце (Russian on QWERTY)",
    "rfhfylfi": "карандаш (Russian on QWERTY)",
    "lj,hsq": "добрый (Russian on QWERTY)",
    "crfqg": "скайп (Russian on QWERTY)",
}

NON_ENGLISH_PASSWORDS = (
    "contraseña", "contrasena", "bonjour", "soleil", "amour", "schatz", "hallo",
    "passwort", "geheim", "teamo", "woaini", "nihao", "daisuki", "namaste",
    "habibi", "gracias", "obrigado", "bienvenue", "libertad", "estrella", "corazon",
    "liebe", "freund", "sicherheit", "bonjour1", "salut", "merhaba", "privet",
)

PROFANITY_FRUSTRATION = (
    "fuckyou", "fuckoff", "bullshit", "ihatework", "notagain", "stupidpassword",
    "shitpass", "asshole", "bitch", "damnit", "whocares", "whatever", "ihateyou",
    "screwyou", "pissedoff", "goddamnit", "motherfucker", "fucking",
)

ZODIAC_SPIRITUAL = (
    "aries", "taurus", "gemini", "cancer", "virgo", "libra", "scorpio",
    "sagittarius", "capricorn", "aquarius", "pisces", "jesus", "christ", "allah",
    "buddha", "blessed", "angel", "believe", "faith", "hope", "destiny", "karma",
)

SHORT_COMPOUND_WORDS = {
    "blue", "red", "green", "black", "white", "gold", "silver", "dark", "cold",
    "hot", "big", "little", "happy", "sweet", "super", "cool", "fast", "wild",
    "free", "good", "best", "real", "true", "star", "moon", "sun", "sky", "fire",
    "ice", "snow", "rain", "wind", "rock", "tree", "leaf", "rose", "wolf", "bear",
    "lion", "tiger", "bird", "fish", "cat", "dog", "fox", "duck", "car", "bike",
    "ship", "home", "house", "room", "door", "king", "queen", "girl", "boy", "man",
    "day", "night", "time", "life", "love", "heart", "dream", "game", "play",
    "work", "code", "pass", "word", "book", "song", "food", "cake", "milk",
    "coffee", "tea", "apple", "water", "flower", "power", "world", "light",
}

COMMON_PREFIXES = ("my", "the", "ilove", "super", "master", "real", "official", "mr", "ms", "big", "new")
COMMON_SUFFIXES = ("pass", "pwd", "login", "admin", "rocks", "sucks", "man", "girl", "boy", "forever", "lover", "king", "queen")

TEXT_SPEAK = ("4ever", "2nite", "2day", "4real", "gr8", "sk8er", "sk8r", "kool", "luv", "xoxo", "phat", "l8r", "w8ing", "b4you", "thx")

SEASONS = ("winter", "spring", "summer", "autumn", "fall")
MONTHS = (
    "january", "february", "march", "april", "june", "july", "august",
    "september", "october", "november", "december",
    "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec",
)
DAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "friyay")
HOLIDAYS = (
    "christmas", "xmas", "halloween", "newyear", "easter", "thanksgiving",
    "valentine", "diwali", "ramadan", "hanukkah", "boxingday", "eid",
)

# Keyboard walks (QWERTY, shifted, vertical/zig-zag, numpad, AZERTY, QWERTZ, Dvorak, Colemak)
KEYBOARD_WALKS = (
    # QWERTY horizontal
    "1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm",
    # Vertical & zig-zag
    "1qaz", "2wsx", "3edc", "4rfv", "5tgb", "6yhn", "7ujm", "8ik,", "9ol.", "0p;/",
    "qazwsxedc", "wsxedcrfv", "edcrfvtgb", "rfvtgbyhn", "tgbyhnujm",
    "1qaz2wsx3edc4rfv", "zaq1xsw2cde3vfr4",
    "1q2w3e4r5t6y7u8i9o0p", "q1w2e3r4", "a1s2d3f4", "z1x2c3v4",
    "qweasdzxc", "werdsfxcv", "ertfghcvb",
    # Numpad / ATM grid (columns, diagonals, Z/L shapes)
    "789654321", "147258369", "741852963", "147852", "2580", "159357", "753951",
    "14789", "74123", "96321", "36987", "789456123",
    # AZERTY
    "azertyuiop", "qsdfghjklm", "wxcvbn",
    # QWERTZ
    "qwertzuiop", "yxcvbnm",
    # Dvorak
    "pyfgcrl", "aoeuidhtns", "qjkxbmwvz",
    # Colemak
    "qwfpgjluy", "arstdhneio", "zxcvbkm",
)

T9_WORDS = {
    "5683": "love",
    "4663": "home",
    "7277": "pass",
    "72779673": "password",
    "23646": "admin",
    "2229": "baby",
    "43556": "hello",
    "9352663": "welcome",
    "732738": "secret",
    "326459": "family",
}

MATH_CONSTANTS = {
    "314159": "Pi (3.14159...)",
    "271828": "Euler's number (2.71828...)",
    "161803": "Golden ratio (1.61803...)",
    "112358": "Fibonacci sequence",
    "1235813": "Fibonacci sequence",
    "2481632": "Powers of 2",
    "10242048": "Powers of 2",
    "20484096": "Powers of 2",
}

CULTURAL_NUMBERS = {
    "1337": "1337 (leet)",
    "80085": "80085",
    "8675309": "867-5309",
    "5201314": "5201314",
    "42069": "42069",
    "69420": "69420",
    "007": "007",
    "666": "666",
    "777": "777",
    "888888": "888888",
    "1984": "1984",
    "2001": "2001",
}

HEX_PLACEHOLDERS = (
    "deadbeef", "cafebabe", "badc0ffe", "badcoffee", "feedface", "0123456789abcdef",
    "abcdef0123456789", "ffffffff", "aabbccdd", "deadc0de", "1234567890abcdef",
)

ENGLISH_BIGRAMS = {
    "th", "he", "in", "er", "an", "re", "on", "at", "en", "nd", "ti", "es", "or",
    "te", "of", "ed", "is", "it", "al", "ar", "st", "to", "nt", "ng", "se", "ha",
    "as", "ou", "io", "le", "ve", "co", "me", "de", "hi", "ri", "ro", "ic", "ne",
    "ea", "ra", "ce", "li", "ch", "ll", "be", "ma", "si", "om", "ur",
}

SHIFT_MAP = str.maketrans("!@#$%^&*()_+{}|:\"<>?~", "1234567890-=[]\\;',./`")
LEET_MAP = str.maketrans({
    "@": "a", "4": "a", "3": "e", "1": "i", "!": "i", "|": "i",
    "0": "o", "$": "s", "5": "s", "7": "t", "+": "t", "8": "b",
    "9": "g", "6": "g", "2": "z",
})

SEQUENCES = (
    string.ascii_lowercase,
    string.ascii_uppercase,
    string.digits,
    string.digits[::-1],
    string.ascii_lowercase[::-1],
)

SEASON_YEAR_RE = re.compile(r"(winter|spring|summer|autumn|fall)[-_./]?(?:19|20)?\d{2}", re.IGNORECASE)
MONTH_YEAR_RE = re.compile(
    r"(?:january|february|march|april|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)[-_./]?(?:19|20)?\d{2}",
    re.IGNORECASE,
)
UK_POSTCODE_RE = re.compile(r"\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}\b", re.IGNORECASE)
PHONE_RE = re.compile(r"(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3,5}\)?[-.\s]?\d{3}[-.\s]?\d{3,4}|07\d{9})")
SSN_NI_RE = re.compile(r"(?:\b\d{3}-\d{2}-\d{4}\b|\b[A-CEGHJ-PR-TW-Z]{2}\d{6}[A-D]\b)", re.IGNORECASE)
CORPORATE_MASK_RE = re.compile(r"^[A-Z][a-z]{2,}\d{1,4}[!@#$%^&*?._-]$")
BOOKEND_RE = re.compile(r"^([!*_@#\-+~(\[{<]).{3,}([)!*_@#\-+~\]}>])$")
BOOKEND_PAIRS = {
    "!": "!", "*": "*", "_": "_", "@": "@", "#": "#", "-": "-", "+": "+", "~": "~",
    "(": ")", "[": "]", "{": "}", "<": ">",
}
TRAILING_DIGITS_RE = re.compile(r"(?<=[a-zA-Z])(?:1234?|01|69|99|007|420|(?:19|20)\d{2}|1)[!@#$%^&*?._-]*$")


def normalize_leet(text: str) -> str:
    return text.lower().translate(LEET_MAP)


def _first_match(text: str, leet: str, words: tuple[str, ...], min_len: int = 4) -> tuple[str, bool]:
    for word in words:
        if len(word) < min_len:
            continue
        if word in text:
            return word, False
        if word in leet:
            return word, True
    return "", False


def _char_class(ch: str) -> str:
    if ch.isalpha():
        return "L"
    if ch.isdigit():
        return "D"
    return "S"


def _zero_interleaving(password: str) -> bool:
    if len(password) < 8:
        return False
    runs: list[str] = []
    for ch in password:
        cls = _char_class(ch)
        if not runs or runs[-1] != cls:
            runs.append(cls)
    # 2 or 3 contiguous blocks where each class appears only once (e.g., abcdefg1234!@)
    return 2 <= len(runs) <= 3 and len(runs) == len(set(runs))


def _alternating_case(password: str) -> bool:
    letters = [ch for ch in password if ch.isalpha()]
    if len(letters) < 6:
        return False
    flips = sum(1 for a, b in zip(letters, letters[1:]) if a.isupper() != b.isupper())
    return flips >= len(letters) - 2


def _is_palindrome(password: str) -> bool:
    cleaned = re.sub(r"[^a-z0-9]", "", password.lower())
    return len(cleaned) >= 5 and cleaned == cleaned[::-1]


def _stepped_numeric_sequence(password: str) -> str:
    for match in re.finditer(r"\d{4,}", password):
        digits = match.group(0)
        for i in range(len(digits) - 3):
            chunk = digits[i:i + 4]
            diffs = [int(chunk[j + 1]) - int(chunk[j]) for j in range(3)]
            if len(set(diffs)) == 1 and abs(diffs[0]) >= 2:
                return chunk
        # Check 2-digit stepped progressions like 102030
        if len(digits) >= 6:
            for i in range(0, len(digits) - 5, 2):
                a, b, c = int(digits[i:i + 2]), int(digits[i + 2:i + 4]), int(digits[i + 4:i + 6])
                if b - a == c - b and b - a != 0:
                    return digits[i:i + 6]
    return ""


def _repeated_digit_pairs(password: str) -> str:
    match = re.search(r"(?:(\d)\1){3,}|(\d{2,4})\2{1,}", password)
    return match.group(0) if match else ""


def _shannon_entropy_per_char(password: str) -> float:
    if not password:
        return 0.0
    counts = Counter(password)
    length = len(password)
    return round(-sum((c / length) * math.log2(c / length) for c in counts.values()), 2)


def _compressibility_ratio(password: str) -> float:
    raw = password.encode("utf-8")
    if len(raw) < 12:
        return 1.0
    # Subtract 6 bytes zlib header/checksum overhead to measure actual payload compressibility
    compressed = max(len(zlib.compress(raw, level=9)) - 6, 1)
    return round(compressed / len(raw), 2)


def _natural_language_score(password: str) -> float:
    letters = "".join(ch for ch in password.lower() if ch in string.ascii_lowercase)
    if len(letters) < 6:
        return 0.0
    bigrams = [letters[i:i + 2] for i in range(len(letters) - 1)]
    hits = sum(1 for bg in bigrams if bg in ENGLISH_BIGRAMS)
    return round(hits / len(bigrams), 2)


def _detect_two_word_compound(password: str) -> tuple[str, str]:
    # Single-separator compound (blue-sky, coffee_time, red.apple)
    sep_match = re.match(r"^([a-zA-Z]{3,})([-_.])([a-zA-Z]{3,})\d*[!@#$%^&*?]*$", password)
    if sep_match:
        w1, sep, w2 = sep_match.group(1).lower(), sep_match.group(2), sep_match.group(3).lower()
        if (w1 in SHORT_COMPOUND_WORDS or w1 in CORE_DICTIONARY) and (w2 in SHORT_COMPOUND_WORDS or w2 in CORE_DICTIONARY):
            return f"{w1}{sep}{w2}", "separator"
    # Concatenated two-word combinator (bluedog, happyday, redcar, coldwater)
    alpha = re.sub(r"[^a-z]", "", password.lower())
    if 6 <= len(alpha) <= 14:
        for split in range(3, len(alpha) - 2):
            left, right = alpha[:split], alpha[split:]
            if (left in SHORT_COMPOUND_WORDS or left in CORE_DICTIONARY) and (right in SHORT_COMPOUND_WORDS or right in CORE_DICTIONARY):
                return f"{left}+{right}", "concat"
    return "", ""


def _detect_affix_or_inflection(lowered: str, leet: str) -> tuple[str, str]:
    alpha_tokens = re.findall(r"[a-z]{5,}", lowered)
    if leet != lowered:
        alpha_tokens.extend(re.findall(r"[a-z]{5,}", leet))
    for token in alpha_tokens:
        for prefix in COMMON_PREFIXES:
            if token.startswith(prefix) and token[len(prefix):] in CORE_DICTIONARY:
                return f"{prefix}+{token[len(prefix):]}", "affix"
        for suffix in COMMON_SUFFIXES:
            if token.endswith(suffix) and token[:-len(suffix)] in CORE_DICTIONARY:
                return f"{token[:-len(suffix)]}+{suffix}", "affix"
        for infl in ("ing", "ed", "es", "er", "ly", "s"):
            if token.endswith(infl) and len(token) - len(infl) >= 4:
                base = token[:-len(infl)]
                if base in CORE_DICTIONARY:
                    return f"{base}+{infl}", "inflection"
    return "", ""


def _check_common_password(password: str) -> tuple[bool, bool, str, bool]:
    lowered = password.lower()
    leet = normalize_leet(password)
    if password in COMMON_PASSWORDS or lowered in COMMON_PASSWORDS:
        return True, True, lowered, False
    if leet in COMMON_PASSWORDS:
        return True, True, leet, leet != lowered
    for candidate in COMMON_SUBSTRINGS:
        if candidate in lowered:
            return True, False, candidate, False
        if candidate in leet:
            return True, False, candidate, True
    return False, False, "", False


def _contains_sequence(password: str, length: int = 4) -> str:
    lowered = password.lower()
    for sequence in SEQUENCES:
        for index in range(len(sequence) - length + 1):
            chunk = sequence[index:index + length].lower()
            if chunk in lowered:
                return chunk
    return ""


def _contains_keyboard_walk(password: str, length: int = 4) -> str:
    candidates = (password.lower(), password.translate(SHIFT_MAP).lower())
    for text in candidates:
        for pattern in KEYBOARD_WALKS:
            if len(pattern) < length:
                continue
            for source in (pattern, pattern[::-1]):
                for index in range(len(source) - length + 1):
                    chunk = source[index:index + length]
                    if chunk in text:
                        return chunk
    return ""


def _repeated_run(password: str) -> str:
    match = re.search(r"(.)\1{2,}", password)
    return match.group(0) if match else ""


def _repeated_block(password: str) -> str:
    match = re.search(r"(.{2,8})\1{1,}", password)
    return match.group(0) if match else ""


def evaluate_all_patterns(password: str) -> tuple[dict, list[dict]]:
    """Run all 7 pattern pillars and return (findings_dict, check_groups_list)."""
    lowered = password.lower()
    leet = normalize_leet(password)
    length = len(password)
    unique_count = len(set(password))

    # --- Pillar 1: Structural & Policy-Compliance Masks ---
    corporate_mask = bool(CORPORATE_MASK_RE.match(password))
    trailing_symbol = password[-1] if length >= 4 and password[-1] in "!?.,$*@#" and not password[:-1].endswith(password[-1]) else ""
    letters_only = [c for c in password if c.isalpha()]
    leading_cap_only = (
        len(letters_only) >= 4
        and password[0].isupper()
        and all(c.islower() for c in letters_only[1:])
    )
    trailing_digits_match = TRAILING_DIGITS_RE.search(password) if length >= 5 and any(c.isalpha() for c in password) else None
    trailing_digits = trailing_digits_match.group(0) if trailing_digits_match else ""
    bookend_match = BOOKEND_RE.match(password)
    symbol_bookends = (
        f"{bookend_match.group(1)}...{bookend_match.group(2)}"
        if bookend_match and BOOKEND_PAIRS.get(bookend_match.group(1)) == bookend_match.group(2)
        else ""
    )
    zero_interleaving = _zero_interleaving(password)
    min_length_hugging = length in (8, 10, 12)
    compound_match, compound_kind = _detect_two_word_compound(password)
    single_sep_compound = compound_match if compound_kind == "separator" else ""

    # --- Pillar 2: Expanded Keyboard & Spatial Patterns ---
    keyboard_walk = _contains_keyboard_walk(password)
    shift_cipher_match = ""
    for cipher, (root, direction) in SHIFT_CIPHER_WORDS.items():
        if cipher in lowered:
            shift_cipher_match = f"'{cipher}' → '{root}' ({direction})"
            break
    t9_match = ""
    if password.isdigit() or re.search(r"\d{4,}", password):
        for digits, word in T9_WORDS.items():
            if digits in password:
                t9_match = f"{digits} (T9 for '{word}')"
                break

    # --- Pillar 3: Word Mutations & Cracking-Rule Tricks ---
    reversed_match = ""
    for rev, root in REVERSED_WORDS.items():
        if rev in lowered or rev in leet:
            reversed_match = f"'{rev}' (reverse of '{root}')"
            break
    repeated_block = _repeated_run(password) or _repeated_block(password)
    palindrome = _is_palindrome(password)
    disemvoweled_match = ""
    for stripped, root in DISEMVOWELED_WORDS.items():
        if stripped in lowered:
            disemvoweled_match = f"'{stripped}' (from '{root}')"
            break
    affix_match, affix_kind = _detect_affix_or_inflection(lowered, leet)
    spongebob_case = _alternating_case(password)
    text_speak_match = next((w for w in TEXT_SPEAK if w in lowered), "")
    rot13_match = ""
    for enc, root in ROT13_WORDS.items():
        if enc in lowered:
            rot13_match = f"'{enc}' (ROT13 of '{root}')"
            break

    # --- Pillar 4: Calendar, Seasonal & Personal Number Patterns ---
    season_year_m = SEASON_YEAR_RE.search(password)
    season_year = season_year_m.group(0) if season_year_m else ""
    month_or_day = ""
    month_year_m = MONTH_YEAR_RE.search(password)
    if month_year_m:
        month_or_day = month_year_m.group(0)
    else:
        for w in (*MONTHS[:12], *DAYS):
            if w in lowered:
                month_or_day = w
                break
    holiday_match, holiday_leet = _first_match(lowered, leet, HOLIDAYS, min_len=4)
    date_like = bool(
        re.search(r"(19|20)\d{2}", password)
        or re.search(r"\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b", password)
        or month_year_m
        or season_year_m
    )
    personal_number = ""
    if SSN_NI_RE.search(password):
        personal_number = "SSN / National Insurance format"
    elif UK_POSTCODE_RE.search(password):
        personal_number = "UK postcode format"
    elif PHONE_RE.search(password):
        personal_number = "Phone number format"

    # --- Pillar 5: Contextual, Service & Default Patterns ---
    default_it_match, default_it_leet = _first_match(lowered, leet, DEFAULT_IT_WORDS, min_len=4)
    site_brand_match, site_brand_leet = _first_match(lowered, leet, SITE_BRAND_WORDS, min_len=4)
    tech_device_match, tech_device_leet = _first_match(lowered, leet, TECH_DEVICE_WORDS, min_len=4)
    geo_match, geo_leet = _first_match(lowered, leet, GEO_WORDS, min_len=4)

    # --- Pillar 6: Cultural, Linguistic & Multi-Word Patterns ---
    family_match, family_leet = _first_match(lowered, leet, FAMILY_WORDS, min_len=4)
    pet_match, pet_leet = _first_match(lowered, leet, PET_WORDS, min_len=4)
    fans_match, fans_leet = _first_match(lowered, leet, FANS_WORDS, min_len=4)
    fantasy_match, fantasy_leet = _first_match(lowered, leet, FANTASY_WORDS, min_len=4)
    two_word_concat = compound_match if compound_kind == "concat" else ""
    cliche_phrase = next((p for p in CLICHE_PASSPHRASES if p in re.sub(r"[^a-z0-9]", "", lowered)), "")
    initialism_match = next((a for a in INITIALISMS if re.search(rf"(?:^|[^a-z]){re.escape(a)}(?:$|[^a-z])", lowered)), "")
    cross_kb_match = next((f"'{k}' = {v}" for k, v in CROSS_KEYBOARD_FOREIGN.items() if k in lowered), "")
    non_english_match, non_english_leet = _first_match(lowered, leet, NON_ENGLISH_PASSWORDS, min_len=5)
    profanity_match, profanity_leet = _first_match(lowered, leet, PROFANITY_FRUSTRATION, min_len=5)
    zodiac_match, zodiac_leet = _first_match(lowered, leet, ZODIAC_SPIRITUAL, min_len=4)

    # --- Pillar 7: Mathematical, Numeric & Statistical Checks ---
    is_common, is_common_exact, common_match, common_leet = _check_common_password(password)
    sequence = _contains_sequence(password)
    stepped_seq = _stepped_numeric_sequence(password)
    repeated_digits = _repeated_digit_pairs(password)
    math_constant = next((f"{k} ({v})" for k, v in MATH_CONSTANTS.items() if k in password), "")
    cultural_number = next((v for k, v in CULTURAL_NUMBERS.items() if k in password), "")
    low_unique = length >= 6 and unique_count <= max(2, length // 3)
    shannon_per_char = _shannon_entropy_per_char(password)
    compress_ratio = _compressibility_ratio(password)
    high_compressibility = (length >= 12 and compress_ratio < 0.72) or (length >= 8 and shannon_per_char < 2.2)
    ngram_score = _natural_language_score(password)
    high_ngram = ngram_score >= 0.45 and length >= 8
    hex_placeholder = next((h for h in HEX_PLACEHOLDERS if h in lowered), "")

    leet_used = any([
        common_leet, holiday_leet, default_it_leet, site_brand_leet, tech_device_leet,
        geo_leet, family_leet, pet_leet, fans_leet, fantasy_leet, non_english_leet,
        profanity_leet, zodiac_leet,
    ])

    categories = []
    for cid, clabel, cmatch in (
        ("family", "Family & personal names", family_match),
        ("pet", "Pet names", pet_match),
        ("fans", "Sports, teams & fandoms", fans_match),
        ("fantasy", "Fantasies & cliché words", fantasy_match),
    ):
        if cmatch:
            categories.append({"id": cid, "label": clabel, "match": cmatch})

    check_groups = [
        {
            "id": "structural",
            "title": "Structural & Policy Masks",
            "checks": [
                {
                    "id": "corporateMask",
                    "label": "Corporate classic mask (Word123!)",
                    "passed": not corporate_mask,
                    "detail": "Matches Title-case + digits + trailing symbol template" if corporate_mask else "Not a Title-case + digits + symbol mask",
                },
                {
                    "id": "trailingSymbol",
                    "label": "Predictable trailing symbol",
                    "passed": not trailing_symbol,
                    "detail": f"Ends with common trailing symbol '{trailing_symbol}'" if trailing_symbol else "No single predictable trailing symbol",
                },
                {
                    "id": "leadingCapOnly",
                    "label": "Leading-capital-only",
                    "passed": not leading_cap_only,
                    "detail": "Only the first letter is capitalised" if leading_cap_only else "Capitalisation is not limited to first letter",
                },
                {
                    "id": "trailingDigits",
                    "label": "Trailing digits or year",
                    "passed": not trailing_digits,
                    "detail": f"Appends predictable trailing digits '{trailing_digits}'" if trailing_digits else "No predictable trailing digits",
                },
                {
                    "id": "symbolBookends",
                    "label": "Symbol wrappers / bookends",
                    "passed": not symbol_bookends,
                    "detail": f"Wrapped in matching punctuation ({symbol_bookends})" if symbol_bookends else "No matching symbol wrappers",
                },
                {
                    "id": "zeroInterleaving",
                    "label": "Character-class clustering",
                    "passed": not zero_interleaving,
                    "detail": "Character types are grouped in contiguous blocks rather than mixed" if zero_interleaving else "Character classes are interleaved or uniform",
                },
                {
                    "id": "minLengthHugging",
                    "label": "Minimum-length hugging (8 / 10 / 12)",
                    "passed": not min_length_hugging,
                    "detail": f"Exactly {length} characters — lands right on a common policy minimum" if min_length_hugging else f"Length ({length}) avoids common policy-minimum thresholds",
                },
                {
                    "id": "singleSepCompound",
                    "label": "Single-separator compound",
                    "passed": not single_sep_compound,
                    "detail": f"Two common words joined by one separator ('{single_sep_compound}')" if single_sep_compound else "No predictable 2-word separator compound",
                },
            ],
        },
        {
            "id": "spatial",
            "title": "Keyboard & Spatial Patterns",
            "checks": [
                {
                    "id": "keyboardWalk",
                    "label": "2D, shifted, numpad & non-QWERTY walks",
                    "passed": not keyboard_walk,
                    "detail": f"Detected keyboard/numpad walk '{keyboard_walk}'" if keyboard_walk else "No QWERTY, AZERTY, QWERTZ, Dvorak, Colemak, or numpad walk",
                },
                {
                    "id": "shiftCipher",
                    "label": "Keyboard-shift cipher",
                    "passed": not shift_cipher_match,
                    "detail": f"Decoded keyboard-shifted word: {shift_cipher_match}" if shift_cipher_match else "No 1-key keyboard-shift cipher detected",
                },
                {
                    "id": "t9Mapping",
                    "label": "Mobile / T9 keypad mapping",
                    "passed": not t9_match,
                    "detail": f"Matches T9 keypad word: {t9_match}" if t9_match else "No T9 keypad word pattern",
                },
            ],
        },
        {
            "id": "mutations",
            "title": "Word Mutations & Cracking Rules",
            "checks": [
                {
                    "id": "leetSpeak",
                    "label": "L33tspeak substitutions",
                    "passed": not leet_used,
                    "detail": "Uses symbol/number substitutions (@, 3, 0, 1, $) to mask a known word" if leet_used else "No l33tspeak word masking detected",
                },
                {
                    "id": "reversedWord",
                    "label": "Reversed dictionary word",
                    "passed": not reversed_match,
                    "detail": f"Contains reversed word {reversed_match}" if reversed_match else "No reversed common word",
                },
                {
                    "id": "repeatedOrPalindrome",
                    "label": "Doubled, repeated, or mirrored string",
                    "passed": not (repeated_block or palindrome),
                    "detail": (
                        f"Repeated block '{repeated_block}'" if repeated_block else "Mirrored palindrome pattern"
                    ) if (repeated_block or palindrome) else "No repeated blocks or palindrome",
                },
                {
                    "id": "disemvoweled",
                    "label": "Disemvoweled (vowel-stripped) word",
                    "passed": not disemvoweled_match,
                    "detail": f"Matches vowel-stripped word {disemvoweled_match}" if disemvoweled_match else "No vowel-stripped common word",
                },
                {
                    "id": "affixOrInflection",
                    "label": "Common prefix, suffix, or inflection",
                    "passed": not affix_match,
                    "detail": f"Dictionary word with common {affix_kind} ({affix_match})" if affix_match else "No common prefix/suffix/inflection rule match",
                },
                {
                    "id": "spongebobCase",
                    "label": "Alternating / SpongeBob case",
                    "passed": not spongebob_case,
                    "detail": "Letters toggle upper/lower case in a predictable pattern" if spongebob_case else "No alternating-case pattern",
                },
                {
                    "id": "textSpeak",
                    "label": "Phonetic & text-speak shorthand",
                    "passed": not text_speak_match,
                    "detail": f"Contains SMS/phonetic shorthand '{text_speak_match}'" if text_speak_match else "No text-speak shorthand",
                },
                {
                    "id": "rot13Cipher",
                    "label": "ROT13 / substitution cipher",
                    "passed": not rot13_match,
                    "detail": f"Matches ROT13-encoded word {rot13_match}" if rot13_match else "No ROT13-encoded common word",
                },
            ],
        },
        {
            "id": "calendar",
            "title": "Calendar, Seasonal & Personal Numbers",
            "checks": [
                {
                    "id": "seasonYear",
                    "label": "Season + Year rotation cliché",
                    "passed": not season_year,
                    "detail": f"Matches seasonal rotation pattern '{season_year}'" if season_year else "No Season+Year pattern",
                },
                {
                    "id": "monthOrDay",
                    "label": "Month or day of the week",
                    "passed": not month_or_day,
                    "detail": f"Contains calendar word '{month_or_day}'" if month_or_day else "No month or weekday name",
                },
                {
                    "id": "holiday",
                    "label": "Holiday or seasonal event",
                    "passed": not holiday_match,
                    "detail": f"Contains holiday term '{holiday_match}'" if holiday_match else "No holiday name",
                },
                {
                    "id": "dateLike",
                    "label": "Date or year",
                    "passed": not date_like,
                    "detail": "Contains a year or formatted date" if date_like else "No obvious date or year",
                },
                {
                    "id": "personalNumber",
                    "label": "Phone, postcode, or ID format",
                    "passed": not personal_number,
                    "detail": f"Matches {personal_number}" if personal_number else "No phone, postcode, or SSN/NI format",
                },
            ],
        },
        {
            "id": "contextual",
            "title": "Contextual, Service & Default Patterns",
            "checks": [
                {
                    "id": "defaultIt",
                    "label": "Default / IT onboarding credential",
                    "passed": not default_it_match,
                    "detail": f"Matches default credential term '{default_it_match}'" if default_it_match else "No default IT credential",
                },
                {
                    "id": "siteBrand",
                    "label": "Popular site, app, or company name",
                    "passed": not site_brand_match,
                    "detail": f"Contains service/brand name '{site_brand_match}'" if site_brand_match else "No popular service or brand name",
                },
                {
                    "id": "techDevice",
                    "label": "Tech & device vocabulary",
                    "passed": not tech_device_match,
                    "detail": f"Contains tech/device word '{tech_device_match}'" if tech_device_match else "No common tech/device vocabulary",
                },
                {
                    "id": "geographic",
                    "label": "City, country, or street identifier",
                    "passed": not geo_match,
                    "detail": f"Contains geographic name '{geo_match}'" if geo_match else "No major city/country/street pattern",
                },
            ],
        },
        {
            "id": "cultural",
            "title": "Cultural, Personal & Multi-Word Patterns",
            "checks": [
                {
                    "id": "family",
                    "label": "Family & personal names",
                    "passed": not family_match,
                    "detail": f"Matched '{family_match}'" if family_match else "No common family term or given name",
                },
                {
                    "id": "pet",
                    "label": "Pet names",
                    "passed": not pet_match,
                    "detail": f"Matched '{pet_match}'" if pet_match else "No common pet name",
                },
                {
                    "id": "fans",
                    "label": "Sports, teams, brands & fandoms",
                    "passed": not fans_match,
                    "detail": f"Matched '{fans_match}'" if fans_match else "No team, brand, or fandom term",
                },
                {
                    "id": "fantasy",
                    "label": "Fantasies & cliché words",
                    "passed": not fantasy_match,
                    "detail": f"Matched '{fantasy_match}'" if fantasy_match else "No fantasy/cliché term",
                },
                {
                    "id": "twoWordConcat",
                    "label": "Two-word combinator",
                    "passed": not two_word_concat,
                    "detail": f"Two short common words stuck together ({two_word_concat})" if two_word_concat else "No short 2-word combinator",
                },
                {
                    "id": "clichePhrase",
                    "label": "Cliché passphrase or quote",
                    "passed": not cliche_phrase,
                    "detail": f"Matches famous/cliché passphrase '{cliche_phrase}'" if cliche_phrase else "No famous cliché passphrase",
                },
                {
                    "id": "initialism",
                    "label": "Common acronym / initialism",
                    "passed": not initialism_match,
                    "detail": f"Contains common acronym '{initialism_match}'" if initialism_match else "No common internet acronym",
                },
                {
                    "id": "crossKeyboard",
                    "label": "Cross-keyboard foreign transliteration",
                    "passed": not cross_kb_match,
                    "detail": f"Matches foreign QWERTY transliteration ({cross_kb_match})" if cross_kb_match else "No cross-keyboard foreign word",
                },
                {
                    "id": "nonEnglish",
                    "label": "Common non-English / Pinyin password",
                    "passed": not non_english_match,
                    "detail": f"Matches common non-English word '{non_english_match}'" if non_english_match else "No common non-English password",
                },
                {
                    "id": "profanity",
                    "label": "Profanity or frustration phrase",
                    "passed": not profanity_match,
                    "detail": f"Contains common frustration/profanity term '{profanity_match}'" if profanity_match else "No common frustration phrase",
                },
                {
                    "id": "zodiacSpiritual",
                    "label": "Zodiac, religious & motivational terms",
                    "passed": not zodiac_match,
                    "detail": f"Contains '{zodiac_match}'" if zodiac_match else "No zodiac/spiritual cliché",
                },
            ],
        },
        {
            "id": "statistical",
            "title": "Mathematical, Numeric & Statistical Checks",
            "checks": [
                {
                    "id": "commonPassword",
                    "label": "Common / RockYou substring check",
                    "passed": not is_common,
                    "detail": f"Matched common/RockYou pattern '{common_match}'" if is_common else "Not in local common/RockYou patterns",
                },
                {
                    "id": "sequence",
                    "label": "Alphabetical or numeric sequence",
                    "passed": not (sequence or stepped_seq),
                    "detail": (
                        f"Contains sequence '{sequence}'" if sequence else f"Stepped numeric progression '{stepped_seq}'"
                    ) if (sequence or stepped_seq) else "No linear or stepped sequence",
                },
                {
                    "id": "repeatedDigits",
                    "label": "Repeated digit blocks & pairs",
                    "passed": not repeated_digits,
                    "detail": f"Repeated digit pattern '{repeated_digits}'" if repeated_digits else "No repeated digit blocks",
                },
                {
                    "id": "mathConstant",
                    "label": "Math constant or famous sequence",
                    "passed": not math_constant,
                    "detail": f"Contains {math_constant}" if math_constant else "No Pi/Euler/Fibonacci/power-of-2 sequence",
                },
                {
                    "id": "culturalNumber",
                    "label": "Culturally significant number",
                    "passed": not cultural_number,
                    "detail": f"Contains well-known number '{cultural_number}'" if cultural_number else "No common pop-culture number",
                },
                {
                    "id": "lowUnique",
                    "label": "Unique character variety",
                    "passed": not low_unique,
                    "detail": f"Only {unique_count} unique characters across length {length}" if low_unique else f"{unique_count} unique characters",
                },
                {
                    "id": "compressibility",
                    "label": "Shannon entropy & compressibility",
                    "passed": not high_compressibility,
                    "detail": f"Repetitive structure ({shannon_per_char} bits/char, compression ratio {compress_ratio})" if high_compressibility else f"Good randomness ({shannon_per_char} bits/char)",
                },
                {
                    "id": "ngramNaturalness",
                    "label": "Natural-language n-gram score",
                    "passed": not high_ngram,
                    "detail": f"High English bigram density ({int(ngram_score * 100)}%) — looks word-like" if high_ngram else f"Low natural-language bigram density ({int(ngram_score * 100)}%)",
                },
                {
                    "id": "hexPlaceholder",
                    "label": "Hexadecimal or placeholder string",
                    "passed": not hex_placeholder,
                    "detail": f"Contains hex placeholder '{hex_placeholder}'" if hex_placeholder else "No hex placeholder string",
                },
            ],
        },
    ]

    findings = {
        "commonPassword": is_common,
        "commonPasswordExact": is_common_exact,
        "commonPasswordMatch": common_match,
        "sequence": sequence or stepped_seq,
        "keyboardWalk": keyboard_walk,
        "repeated": repeated_block or repeated_digits or ("palindrome" if palindrome else ""),
        "dateLike": date_like,
        "leetSpeak": leet_used,
        "familyMatch": family_match,
        "petMatch": pet_match,
        "fansMatch": fans_match,
        "fantasyMatch": fantasy_match,
        "commonWordMatch": default_it_match or site_brand_match or tech_device_match or geo_match,
        "corporateMask": corporate_mask,
        "seasonYear": season_year,
        "shannonPerChar": shannon_per_char,
        "compressibilityRatio": compress_ratio,
        "ngramScore": ngram_score,
        "categories": categories,
        "leadingOrTrailingSpace": password[:1].isspace() or password[-1:].isspace(),
        "onlyDigits": password.isdigit(),
        "onlyLetters": password.isalpha(),
    }
    return findings, check_groups
