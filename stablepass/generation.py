"""Password candidate generation and leak-checked generation loop.

Supports three generation modes:
- random: Cryptographically random characters (Super Secure), filtered through our
  7-pillar pattern engine so generated passwords pass Analyse with flying colours.
- memorable: High-entropy NCSC/EFF-style passphrases using unrelated random words
  joined by a separator (dash, dot, underscore, space, or random symbol).
- pronounceable: Random consonant-vowel syllables (no dictionary words, easy to type).
"""

from __future__ import annotations

import secrets
import string

from flask import request

from .config import MAX_GENERATION_ATTEMPTS, WEAK_PASSWORD_MESSAGE
from .guidelines import get_guidelines
from .hash_lookup import lookup_hashes
from .hashing import CharacterCount, compute_hashes
from .password_analysis import analyze_password
from .password_patterns import evaluate_all_patterns

AMBIGUOUS_CHARS = set("0O1lI|`'\"")
SAFE_SYMBOLS = "!@#$%^&*-_=+?:~"

# Curated vivid, unrelated English words for Memorable Passphrases (excludes common password clichés).
PASSPHRASE_WORDS = (
    "acorn", "alder", "amber", "anchor", "anise", "apron", "arbor", "aspen", "atlas", "attic",
    "badger", "bamboo", "banjo", "barge", "basalt", "basin", "beacon", "beaker", "belfry", "birch",
    "bison", "bistro", "blazer", "blimp", "bonsai", "boulder", "bramble", "breeze", "briar", "bronze",
    "brook", "bucket", "burlap", "cactus", "cairn", "calico", "camber", "canopy", "canyon", "carafe",
    "caribou", "carpet", "cashew", "caster", "cavern", "cedar", "cellar", "chalet", "chisel", "cinder",
    "citron", "clasp", "clover", "cobalt", "cobble", "compass", "condor", "copper", "coral", "cornet",
    "cotton", "cradle", "crater", "crayon", "cricket", "crocus", "crumpet", "crystal", "culvert", "cupola",
    "currant", "cypress", "dagger", "dahlia", "damask", "dapper", "deluge", "denim", "diadem", "dinghy",
    "dolphin", "domino", "drifter", "drizzle", "duffel", "duster", "easel", "edifice", "egret", "elder",
    "elmwood", "embark", "ember", "emerald", "enamel", "endive", "ermine", "estuary", "fable", "falcon",
    "fathom", "fennel", "ferret", "fiddle", "filbert", "finial", "fjord", "flannel", "flint", "flotsam",
    "fodder", "foliage", "forage", "fossil", "fresco", "frigate", "funnel", "furlong", "galleon", "gambit",
    "gannet", "garland", "garnet", "gazebo", "gecko", "geyser", "gibbon", "gimbal", "gingko", "glacier",
    "glider", "goblet", "gondola", "gopher", "granite", "gravel", "griffin", "grotto", "grouse", "gullet",
    "gusset", "haddock", "halcyon", "hamlet", "hammock", "harbor", "harrier", "harvest", "hatchet", "hawthorn",
    "hazel", "heather", "hemlock", "herald", "heron", "hickory", "hilltop", "hoist", "hollow", "hornet",
    "howler", "hummock", "hurdle", "hyacinth", "ibex", "icicle", "iguana", "indigo", "ingot", "inlet",
    "isthmus", "ivory", "jackdaw", "jargon", "javelina", "jerboa", "jetsam", "jigsaw", "juniper", "kayak",
    "kestrel", "kettle", "kiln", "kimono", "kindling", "kiosk", "knapsack", "knoll", "kumquat", "lagoon",
    "lamprey", "lancet", "lantern", "larch", "larder", "larkspur", "lasso", "lathe", "lattice", "laurel",
    "ledger", "lemming", "lentil", "lichen", "lilac", "limpet", "linden", "linnet", "lizard", "loam",
    "locket", "locust", "lodger", "logbook", "longbow", "lozenge", "lumber", "lupine", "lyre", "macaw",
    "mackerel", "madder", "magnet", "magpie", "mahogany", "mallet", "mallow", "mammoth", "mandolin", "mangrove",
    "mantis", "marimba", "marmot", "marquee", "marrow", "marshal", "marten", "mascot", "mastiff", "mattock",
    "meadow", "medlar", "meerkat", "melody", "merino", "mesa", "midday", "millet", "minnow", "mirage",
    "mitten", "moat", "mocking", "mohair", "mollusk", "monarch", "mongoose", "monolith", "monsoon", "moraine",
    "mortar", "mosaic", "mossy", "mote", "muffin", "mullet", "mural", "musket", "muskrat", "mustard",
    "myrtle", "narwhal", "nectar", "nettle", "newt", "nickel", "nimble", "noodle", "nougat", "nutmeg",
    "oakum", "obelisk", "ocelot", "ochre", "octave", "odyssey", "okapi", "oleander", "olive", "omelet",
    "onyx", "opal", "opossum", "orchard", "oregano", "oriole", "orrery", "osprey", "otter", "outcrop",
    "outpost", "ovoid", "oxbow", "oyster", "paddock", "padlock", "pagoda", "paisley", "palate", "palisade",
    "pampas", "panache", "pangolin", "pannier", "paprika", "papyrus", "parapet", "parcel", "parchment", "parlor",
    "parsley", "parsnip", "pasture", "patina", "peacock", "pebble", "pelican", "pendant", "pendulum", "penguin",
    "peony", "perch", "pergola", "peridot", "petrel", "pewter", "pheasant", "piccolo", "picket", "pierogi",
    "pilgrim", "pillar", "pimento", "pinnace", "pinnacle", "pintail", "pipit", "pistachio", "pitcher", "plover",
    "plumage", "plumb", "plummet", "plush", "pocket", "pointer", "polenta", "pollen", "pomelo", "poncho",
    "poplar", "porpoise", "portico", "possum", "potash", "pouch", "prairie", "praline", "pretzel", "primrose",
    "prism", "privet", "proverb", "puffin", "pulley", "pumice", "pumper", "punnet", "purloin", "pylon",
    "quagga", "quahog", "quail", "quarry", "quartz", "quasar", "quaver", "quince", "quiver", "quokka",
    "raccoon", "radish", "rafter", "raisin", "ramble", "ramrod", "rancher", "raptor", "rascal", "ratchet",
    "rattan", "ravine", "rebus", "redbud", "redwood", "reindeer", "reliquary", "remora", "rhubarb", "ribbon",
    "rickshaw", "riddle", "ridgeline", "rigging", "ripple", "rivet", "rivulet", "roadway", "roebuck", "rosette",
    "rotunda", "rowlock", "rubric", "rudder", "ruffle", "runnel", "russet", "rutabaga", "saffron", "saguaro",
    "salver", "samovar", "sandal", "sandbar", "sandpiper", "sapling", "sapphire", "sardine", "satchel", "satin",
    "saucer", "savanna", "savory", "scabbard", "scaffold", "scallop", "scamper", "scepter", "schooner", "scimitar",
    "sconce", "scooter", "scoria", "scourge", "scullery", "scupper", "scuttle", "seabird", "seagrass", "seahorse",
    "seamount", "seawall", "sediment", "sequoia", "seraph", "serval", "sesame", "settee", "sextant", "shackle",
    "shallot", "shamrock", "shanty", "sheaf", "shepherd", "sherbet", "shingle", "shoal", "shrew", "shrike",
    "shutter", "shuttle", "sickle", "sidecar", "sierra", "signet", "silage", "silica", "silkworm", "silo",
    "simmer", "sinew", "siskin", "skiff", "skillet", "skimmer", "skylark", "slate", "sledge", "sloop",
    "sluice", "smelter", "smilodon", "snipe", "snorkel", "snowcap", "snowdrop", "snuffbox", "socket", "sojourn",
    "solstice", "sombrero", "sonata", "sorghum", "sorrel", "spangle", "sparrow", "spatula", "spelt", "spigot",
    "spindle", "spinet", "spinnaker", "spire", "spirea", "splint", "sponge", "spool", "spoonbill", "sprig",
    "sprocket", "spruce", "spyglass", "squall", "squash", "stallion", "stanchion", "starling", "stave", "steeple",
    "stetson", "steward", "stibnite", "stipple", "stirrup", "stockade", "stoker", "stollen", "stork", "stratum",
    "stucco", "sturgeon", "stylus", "sumac", "sundial", "sunfish", "surcoat", "surfbird", "swallow", "swamp",
    "swivel", "sycamore", "tabard", "tabby", "tableau", "tackle", "tadpole", "taffeta", "taiga", "tailor",
    "talisman", "tallow", "tamale", "tamarin", "tamarind", "tamper", "tanager", "tandem", "tangelo", "tannery",
    "tansy", "tapestry", "tapioca", "tapir", "tarmac", "tarnish", "tarpon", "tarragon", "tartan", "tassel",
    "tawny", "teacup", "teak", "teasel", "tempest", "tendril", "tenon", "terrace", "terrapin", "terrier",
    "tether", "thatch", "thimble", "thistle", "thrasher", "thresh", "thrift", "thrush", "thyme", "tibet",
    "tideland", "tilapia", "tiller", "timber", "timbale", "timpani", "tinder", "tinfoil", "tingle", "tinker",
    "tinsel", "tippet", "titmouse", "toadflax", "toboggan", "toddler", "toggle", "tolbooth", "tomahawk", "tombolo",
    "tonsil", "topaz", "topiary", "topsail", "torii", "torpedo", "tortilla", "tortoise", "toucan", "tourniquet",
    "towhee", "towpath", "tracery", "tractor", "trammel", "trapeze", "trawler", "treacle", "treadle", "trebuchet",
    "trefoil", "trellis", "tremolo", "trencher", "trestle", "trident", "trillium", "trinket", "trireme", "triton",
    "trolley", "trombone", "trooper", "trough", "troupe", "trowel", "truffle", "trundle", "truss", "tuatara",
    "tubule", "tuft", "tulip", "tumbler", "tundra", "tungsten", "tunic", "turban", "turbine", "turbot",
    "tureen", "turmeric", "turnip", "turnkey", "turret", "tussock", "tuxedo", "twill", "twine", "tympani",
    "ukulele", "ulster", "umber", "umbrella", "umiak", "urchin", "urn", "utensil", "valance", "valerian",
    "valise", "valley", "vanguard", "vanilla", "varnish", "vasculum", "vaudeville", "vellum", "velour", "velvet",
    "veneer", "venison", "veranda", "verbena", "verdigris", "verger", "vermilion", "vermouth", "vervain", "vesper",
    "vessel", "vestibule", "vestment", "vetch", "viaduct", "vial", "vibraphone", "vicuna", "vignette", "viking",
    "villager", "vintner", "viola", "violet", "vireo", "virginal", "viscount", "visor", "vixen", "volcano",
    "volley", "volt", "vortex", "votive", "voyager", "vulture", "waddler", "waffle", "wagtail", "wainscot",
    "walleye", "wallaby", "walnut", "walrus", "wampum", "wanderer", "wapiti", "warbler", "warder", "warlock",
    "warren", "warthog", "wasabi", "wasp", "watchman", "waterway", "wattle", "waxwing", "wayfarer", "weasel",
    "weaver", "webbing", "wedge", "weevil", "weir", "welder", "wellhead", "welter", "wendigo", "wharf",
    "wheatear", "whelk", "whetstone", "whimbrel", "whippet", "whirl", "whisk", "whistle", "whitethorn", "whiting",
    "wicket", "widgeon", "wigwam", "wildcat", "wildwood", "willow", "wimble", "wimple", "winch", "windlass",
    "windmill", "windrow", "windsock", "wingnut", "winkle", "winnow", "wisteria", "witch", "wombat", "woodbine",
    "woodcock", "woodland", "woodlark", "woodruff", "woolen", "workbox", "wormwood", "worsted", "wrangler", "wrasse",
    "wreath", "wren", "wrench", "wrestler", "wringer", "wrinkle", "wyvern", "xebec", "xenolith", "xylophone",
    "yacht", "yak", "yam", "yarrow", "yawl", "yeoman", "yew", "yodel", "yoke", "yonder",
    "yucca", "yurt", "zander", "zealot", "zebra", "zebu", "zenith", "zephyr", "zeppelin", "zest",
    "ziggurat", "zinc", "zinnia", "zircon", "zither", "zodiac", "zombie", "zori", "zucchini",
)

CONSONANTS = "bcdfghjkmnpqrstvwxz"
VOWELS = "aeiou"


def parse_generation_request():
    mode = str(request.form.get("PasswordMode", "random")).strip().lower()
    if mode not in ("random", "memorable", "pronounceable"):
        mode = "random"
    exclude_ambiguous = str(request.form.get("ExcludeAmbiguous", "")).strip().lower() in ("1", "true", "yes", "on")
    required_targets = [t.strip() for t in request.form.getlist("RequiredTargets[]") if t.strip()]

    if mode == "memorable":
        try:
            word_count = int(request.form.get("WordCount", "4"))
        except (TypeError, ValueError):
            word_count = 4
        word_count = max(3, min(word_count, 8))
        separator = str(request.form.get("WordSeparator", "-"))
        if separator not in ("-", ".", "_", "/", " ", "random"):
            separator = "-"
        capitalize = str(request.form.get("CapitalizeWords", "true")).strip().lower() in ("1", "true", "yes", "on")
        include_number = str(request.form.get("IncludeNumber", "true")).strip().lower() in ("1", "true", "yes", "on")
        return {
            "mode": "memorable",
            "word_count": word_count,
            "separator": separator,
            "capitalize": capitalize,
            "include_number": include_number,
            "required_targets": required_targets,
        }

    if mode == "pronounceable":
        try:
            word_count = int(request.form.get("WordCount", "4"))
        except (TypeError, ValueError):
            word_count = 4
        word_count = max(3, min(word_count, 7))
        separator = str(request.form.get("WordSeparator", "-"))
        if separator not in ("-", ".", "_", "/", " ", "random"):
            separator = "-"
        capitalize = str(request.form.get("CapitalizeWords", "true")).strip().lower() in ("1", "true", "yes", "on")
        include_number = str(request.form.get("IncludeNumber", "true")).strip().lower() in ("1", "true", "yes", "on")
        return {
            "mode": "pronounceable",
            "word_count": word_count,
            "separator": separator,
            "capitalize": capitalize,
            "include_number": include_number,
            "required_targets": required_targets,
        }

    # Default: random ("Super Secure")
    try:
        PasswordLength = int(request.form["PasswordLength"])
    except (KeyError, TypeError, ValueError):
        return None
    preferences = request.form.getlist("Passwordpreferences[]")
    PasswordCharactersAmount = request.form.getlist("PasswordCharactersAmount[]")
    if PasswordLength >= 8 and preferences:
        return {
            "mode": "random",
            "length": PasswordLength,
            "preferences": preferences,
            "minimums": PasswordCharactersAmount,
            "exclude_ambiguous": exclude_ambiguous,
            "required_targets": required_targets,
        }
    return None


def _is_guessing_time_safe(value: str) -> bool:
    lower = (value or "").lower()
    return "centuries" in lower or "years" in lower


def _target_violations(password: str, required_targets: list[str], guidelines: dict) -> int:
    """Count how many requested compliance/quality targets fail for this candidate."""
    if not required_targets:
        return _count_failed_patterns(password)

    # Fast path: run full lightweight pattern check first
    _, check_groups = evaluate_all_patterns(password)
    pattern_fails = sum(1 for group in check_groups for check in group["checks"] if not check["passed"])
    violations = 0
    if "patterns" in required_targets:
        violations += pattern_fails

    needs_full = any(t in required_targets for t in ("nist", "owasp", "cisa", "ncsc", "guessing", "overview"))
    if not needs_full:
        return violations

    analysis = analyze_password(password, guidelines=guidelines)
    compliance = analysis.get("compliance") or []
    if "nist" in required_targets:
        violations += sum(1 for item in compliance if item["source"].startswith("NIST") and not item["passed"])
    if "owasp" in required_targets:
        violations += sum(1 for item in compliance if item["source"].startswith("OWASP") and not item["passed"])
    if "cisa" in required_targets:
        violations += sum(1 for item in compliance if item["source"] == "CISA" and not item["passed"])
    if "ncsc" in required_targets:
        violations += sum(1 for item in compliance if item["source"] == "NCSC" and not item["passed"])
    if "guessing" in required_targets:
        ct = analysis.get("crackTimes") or {}
        for key in ("onlineThrottled", "onlineUnthrottled", "offlineFastHash", "offlineSlowHash"):
            if not _is_guessing_time_safe(ct.get(key, "")):
                violations += 1
    if "overview" in required_targets:
        c = analysis.get("counts") or {}
        length = c.get("length", 0)
        unique = c.get("unique", 0)
        entropy = analysis.get("entropyBits", 0)
        classes = sum(1 for k in ("lowercase", "uppercase", "numbers", "symbols") if c.get(k, 0) > 0)
        if length < 15:
            violations += 1
        if entropy < 60:
            violations += 1
        if unique <= max(2, length // 3):
            violations += 1
        if classes < 3:
            violations += 1
    return violations


def _count_failed_patterns(password: str) -> int:
    _, check_groups = evaluate_all_patterns(password)
    return sum(1 for group in check_groups for check in group["checks"] if not check["passed"])


def _generate_random_raw(length, preferences, minimums, exclude_ambiguous=False):
    pools = {}
    if "Lowercase" in preferences:
        pools["Lowercase"] = [c for c in string.ascii_lowercase if not (exclude_ambiguous and c in AMBIGUOUS_CHARS)]
    if "Uppercase" in preferences:
        pools["Uppercase"] = [c for c in string.ascii_uppercase if not (exclude_ambiguous and c in AMBIGUOUS_CHARS)]
    if "Symbols" in preferences:
        sym_source = SAFE_SYMBOLS if exclude_ambiguous else string.punctuation
        pools["Symbols"] = [c for c in sym_source if not (exclude_ambiguous and c in AMBIGUOUS_CHARS)]
    if "Numbers" in preferences:
        pools["Numbers"] = [c for c in string.digits if not (exclude_ambiguous and c in AMBIGUOUS_CHARS)]

    all_chars = [c for pool in pools.values() for c in pool]
    if not all_chars:
        all_chars = list(string.ascii_lowercase)

    order = ("Lowercase", "Uppercase", "Symbols", "Numbers")
    req_counts = {}
    for idx, name in enumerate(order):
        if name in pools:
            try:
                req = int(minimums[idx]) if idx < len(minimums) else 0
            except (TypeError, ValueError):
                req = 0
            req_counts[name] = max(0, req)

    # Guarantee minimums directly instead of rejection-sampling in a tight loop
    total_req = sum(req_counts.values())
    if total_req > length:
        # Clamp proportionally if minimums exceed length
        req_counts = {k: 0 for k in req_counts}

    chars = []
    for name, count in req_counts.items():
        pool = pools[name]
        for _ in range(count):
            chars.append(secrets.choice(pool))
    while len(chars) < length:
        chars.append(secrets.choice(all_chars))

    # Cryptographic Fisher-Yates shuffle so character classes are well-interleaved
    for i in range(len(chars) - 1, 0, -1):
        j = secrets.randbelow(i + 1)
        chars[i], chars[j] = chars[j], chars[i]

    return "".join(chars)


def _generate_memorable_raw(word_count=4, separator="-", capitalize=True, include_number=True):
    chosen = []
    used = set()
    while len(chosen) < word_count:
        word = secrets.choice(PASSPHRASE_WORDS)
        if word not in used:
            used.add(word)
            chosen.append(word)

    if capitalize:
        # Capitalize a random subset (at least 2) so it avoids leading-cap-only patterns
        cap_indices = set()
        target_caps = max(2, word_count // 2)
        while len(cap_indices) < min(target_caps, word_count):
            cap_indices.add(secrets.randbelow(word_count))
        chosen = [w.capitalize() if idx in cap_indices else w for idx, w in enumerate(chosen)]

    if include_number:
        # Insert a 2-digit non-year, non-sequence random number in the middle (not trailing!)
        num = str(12 + secrets.randbelow(86))
        while num in ("12", "23", "34", "45", "56", "67", "78", "89", "69", "42", "99", "00", "11", "22", "33", "44", "55", "66", "77", "88"):
            num = str(12 + secrets.randbelow(86))
        insert_pos = 1 + secrets.randbelow(max(1, word_count - 1))
        chosen.insert(insert_pos, num)

    sep_choices = ("-", "_", ".", "/", "+", "~", ":")
    if separator == "random":
        out = chosen[0]
        for token in chosen[1:]:
            out += secrets.choice(sep_choices) + token
        return out
    return separator.join(chosen)


def _generate_pronounceable_raw(word_count=4, separator="-", capitalize=True, include_number=True):
    chunks = []
    for _ in range(word_count):
        # 2-syllable pronounceable non-dictionary chunk (4-5 chars)
        syllables = "".join(secrets.choice(CONSONANTS) + secrets.choice(VOWELS) for _ in range(2))
        if secrets.randbelow(2) == 1:
            syllables += secrets.choice(CONSONANTS)
        chunks.append(syllables)

    if capitalize:
        cap_indices = {secrets.randbelow(word_count), secrets.randbelow(word_count)}
        if len(cap_indices) < 2 and word_count >= 2:
            cap_indices.add((next(iter(cap_indices)) + 1) % word_count)
        chunks = [c.capitalize() if idx in cap_indices else c for idx, c in enumerate(chunks)]

    if include_number:
        num = str(13 + secrets.randbelow(84))
        while num in ("12", "23", "34", "45", "56", "67", "78", "89", "69", "42", "99", "11", "22", "33", "44", "55", "66", "77", "88"):
            num = str(13 + secrets.randbelow(84))
        insert_pos = 1 + secrets.randbelow(max(1, word_count - 1))
        chunks.insert(insert_pos, num)

    sep_choices = ("-", "_", ".", "/", "+", "~")
    if separator == "random":
        out = chunks[0]
        for token in chunks[1:]:
            out += secrets.choice(sep_choices) + token
        return out
    return separator.join(chunks)


def generate_candidate(config_or_length, preferences=None, PasswordCharactersAmount=None):
    """Generate a candidate password and filter through our 7-pillar Analyse engine."""
    if isinstance(config_or_length, dict):
        config = config_or_length
    else:
        config = {
            "mode": "random",
            "length": config_or_length,
            "preferences": preferences or ["Lowercase", "Uppercase", "Symbols", "Numbers"],
            "minimums": PasswordCharactersAmount or ["1", "1", "1", "1"],
            "exclude_ambiguous": False,
        }

    mode = config.get("mode", "random")
    required_targets = config.get("required_targets") or []
    guidelines = get_guidelines() if required_targets else {}
    best_password = ""
    best_fails = 999

    # Draw up to 40 local candidates and immediately accept the first with 0 violations!
    for _ in range(40):
        if mode == "memorable":
            candidate = _generate_memorable_raw(
                word_count=config.get("word_count", 4),
                separator=config.get("separator", "-"),
                capitalize=config.get("capitalize", True),
                include_number=config.get("include_number", True),
            )
        elif mode == "pronounceable":
            candidate = _generate_pronounceable_raw(
                word_count=config.get("word_count", 4),
                separator=config.get("separator", "-"),
                capitalize=config.get("capitalize", True),
                include_number=config.get("include_number", True),
            )
        else:
            candidate = _generate_random_raw(
                length=config["length"],
                preferences=config["preferences"],
                minimums=config["minimums"],
                exclude_ambiguous=config.get("exclude_ambiguous", False),
            )

        fails = _target_violations(candidate, required_targets, guidelines) if required_targets else _count_failed_patterns(candidate)
        if fails == 0:
            return candidate
        if fails < best_fails:
            best_fails = fails
            best_password = candidate

    return best_password


def generate_password_until_clear(
    config,
    selected_hash_ids,
    stop_on_match=True,
    selected_site_ids=None,
):
    attempts = []
    site_health = {}

    for attempt_number in range(1, MAX_GENERATION_ATTEMPTS + 1):
        passwordGenerated = generate_candidate(config)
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
