"""Password candidate generation and leak-checked generation loop.

Supports three generation modes:
- random: Cryptographically random characters (Super Secure), filtered through our
  7-pillar pattern engine so generated passwords pass Analyse with flying colours.
- memorable: High-entropy NCSC/EFF-style passphrases using unrelated random words
  joined by a separator (dash, dot, underscore, space, or random symbol).
- pronounceable: Random consonant-vowel syllables (no dictionary words, easy to type).
"""

from __future__ import annotations

import math
import secrets
import string
import time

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


def _parse_int_clamped(raw, default: int, low: int, high: int) -> int:
    try:
        val = int(raw)
    except (TypeError, ValueError):
        return default
    return max(low, min(val, high))


def parse_generation_request():
    mode = str(request.form.get("PasswordMode", "random")).strip().lower()
    if mode not in ("random", "memorable", "pronounceable"):
        mode = "random"
    exclude_ambiguous = str(request.form.get("ExcludeAmbiguous", "")).strip().lower() in ("1", "true", "yes", "on")
    required_targets = [t.strip() for t in request.form.getlist("RequiredTargets[]") if t.strip()]
    preferences = request.form.getlist("Passwordpreferences[]")
    minimums = request.form.getlist("PasswordCharactersAmount[]")

    if mode in ("memorable", "pronounceable"):
        max_words = 8 if mode == "memorable" else 7
        word_count = _parse_int_clamped(request.form.get("WordCount", "4"), 4, 3, max_words)
        separator = str(request.form.get("WordSeparator", "-"))
        if separator not in ("-", ".", "_", "/", " ", "random"):
            separator = "-"
        capitalize = str(request.form.get("CapitalizeWords", "true")).strip().lower() in ("1", "true", "yes", "on")
        include_number = str(request.form.get("IncludeNumber", "true")).strip().lower() in ("1", "true", "yes", "on")
        min_length = _parse_int_clamped(request.form.get("PasswordLength", "16"), 16, 8, 128)
        if not preferences:
            preferences = ["Lowercase"]
            if capitalize:
                preferences.append("Uppercase")
            if separator != " ":
                preferences.append("Symbols")
            if include_number:
                preferences.append("Numbers")
        if not minimums:
            minimums = [
                "1",
                "1" if "Uppercase" in preferences else "0",
                "1" if "Symbols" in preferences else "0",
                "1" if "Numbers" in preferences else "0",
            ]
        return {
            "mode": mode,
            "length": min_length,
            "word_count": word_count,
            "separator": separator,
            "capitalize": "Uppercase" in preferences and capitalize,
            "include_number": "Numbers" in preferences and include_number,
            "preferences": preferences,
            "minimums": minimums,
            "exclude_ambiguous": exclude_ambiguous,
            "required_targets": required_targets,
        }

    # Default: random ("Super Secure")
    try:
        PasswordLength = int(request.form["PasswordLength"])
    except (KeyError, TypeError, ValueError):
        return None
    if PasswordLength >= 8 and preferences:
        return {
            "mode": "random",
            "length": PasswordLength,
            "preferences": preferences,
            "minimums": minimums,
            "exclude_ambiguous": exclude_ambiguous,
            "required_targets": required_targets,
        }
    return None


def _is_guessing_time_safe(value: str) -> bool:
    lower = (value or "").lower()
    return "centuries" in lower or "years" in lower


def validate_generation_feasibility(config: dict, guidelines: dict | None = None) -> list[str]:
    """Return human-readable reasons if the requested settings can never satisfy the selected targets."""
    reasons: list[str] = []
    mode = config.get("mode", "random")
    targets = set(config.get("required_targets") or [])
    rules = (guidelines or {}).get("rules") or {}

    if mode == "random":
        length = int(config.get("length", 16))
        preferences = list(config.get("preferences") or [])
        minimums = config.get("minimums") or []
        exclude_ambiguous = bool(config.get("exclude_ambiguous", False))

        order = ("Lowercase", "Uppercase", "Symbols", "Numbers")
        total_min = 0
        for idx, name in enumerate(order):
            if name in preferences and idx < len(minimums):
                try:
                    total_min += max(0, int(minimums[idx]))
                except (TypeError, ValueError):
                    pass
        if total_min > length:
            reasons.append(f"Minimum character counts sum to {total_min}, which exceeds length {length}.")

        pool_size = 0
        if "Lowercase" in preferences:
            pool_size += 24 if exclude_ambiguous else 26
        if "Uppercase" in preferences:
            pool_size += 24 if exclude_ambiguous else 26
        if "Numbers" in preferences:
            pool_size += 8 if exclude_ambiguous else 10
        if "Symbols" in preferences:
            pool_size += len([c for c in SAFE_SYMBOLS if not (exclude_ambiguous and c in AMBIGUOUS_CHARS)]) if exclude_ambiguous else len(string.punctuation)

        max_entropy = length * math.log2(pool_size) if pool_size > 0 else 0.0

        nist_min = int(rules.get("nistMinSingleFactor") or 15)
        owasp_min = int(rules.get("owaspMinSingleFactor") or 15)
        cisa_min = int(rules.get("cisaMinLength") or 16)
        ncsc_min = 16
        has_alpha = ("Lowercase" in preferences) or ("Uppercase" in preferences)
        has_numbers = "Numbers" in preferences

        if "nist" in targets and length < nist_min:
            reasons.append(f"NIST SP 800-63B-4 requires at least {nist_min} characters (currently {length}).")
        if "owasp" in targets and length < owasp_min:
            reasons.append(f"OWASP recommends at least {owasp_min} characters (currently {length}).")
        if "cisa" in targets and length < cisa_min:
            reasons.append(f"CISA requires at least {cisa_min} characters (currently {length}).")
        if "ncsc" in targets and length < ncsc_min:
            reasons.append(f"NCSC requires at least {ncsc_min} characters (currently {length}).")
        if "pcidss" in targets:
            if length < 12:
                reasons.append(f"PCI DSS v4.0.1 requires at least 12 characters (currently {length}).")
            if not (has_alpha and has_numbers):
                reasons.append("PCI DSS v4.0.1 requires both alphabetic (Lowercase or Uppercase) and Numbers enabled.")
        if "iso27001" in targets and length < 12:
            reasons.append(f"ISO/IEC 27001:2022 requires at least 12 characters (currently {length}).")
        if "soc2" in targets:
            if length < 12:
                reasons.append(f"SOC 2 (CC6.1 / CC6.2) requires at least 12 characters (currently {length}).")
            if len(preferences) < 3:
                reasons.append(f"SOC 2 requires at least 3 character types (currently {len(preferences)}).")
        if "hipaa" in targets and length < 12:
            reasons.append(f"HIPAA Security Rule requires at least 12 characters (currently {length}).")
        if "cyberessentials" in targets and length < 12:
            reasons.append(f"UK Cyber Essentials requires at least 12 characters (currently {length}).")
        if "cis" in targets and length < 14:
            reasons.append(f"CIS Controls v8.1 requires at least 14 characters (currently {length}).")
        if "gdpr_nis2" in targets:
            if length < 12:
                reasons.append(f"EU/UK GDPR & NIS2 requires at least 12 characters (currently {length}).")
            if max_entropy < 60:
                reasons.append(f"EU/UK GDPR & NIS2 requires 60+ bits of entropy (these settings max out at ~{round(max_entropy)} bits).")
        if "bsi_anssi" in targets:
            if length < 12:
                reasons.append(f"BSI & ANSSI requires at least 12 characters (currently {length}).")
            if len(preferences) < 3 and length < 16:
                reasons.append("BSI & ANSSI requires at least 3 character types (or a 16+ character passphrase).")
            if max_entropy < 64:
                reasons.append(f"BSI & ANSSI requires 64+ bits of entropy (these settings max out at ~{round(max_entropy)} bits).")

        if "overview" in targets:
            if length < 15:
                reasons.append(f"Overview requires at least 15 characters (currently {length}).")
            if len(preferences) < 3:
                selected_label = ", ".join(preferences) if preferences else "none"
                reasons.append(f"Overview requires at least 3 character types (currently {len(preferences)}: {selected_label}).")
            if max_entropy < 60:
                reasons.append(
                    f"Overview requires 60+ bits of entropy, but {length} chars from the selected set maxes out at ~{round(max_entropy)} bits."
                )

        if "guessing" in targets and max_entropy < 59.2:
            reasons.append(
                f"Guessing time target requires years/centuries against offline fast hashes (~60+ bits), "
                f"but these settings max out at ~{round(max_entropy)} bits."
            )

        if "patterns" in targets and preferences == ["Numbers"] and length >= 8:
            # Numbers-only strings frequently fail low-unique-char / digit-only pattern checks at short lengths,
            # though long digit strings can occasionally pass; only flag if mathematically impossible (<10 unique digits at long length).
            pass
    else:
        word_count = int(config.get("word_count", 4))
        min_length = int(config.get("length", 16))
        preferences = list(config.get("preferences") or [])
        capitalize = "Uppercase" in preferences or bool(config.get("capitalize", False))
        include_number = "Numbers" in preferences or bool(config.get("include_number", False))
        separator = str(config.get("separator", "-"))
        has_symbols = "Symbols" in preferences and separator != " "
        has_lower = "Lowercase" in preferences

        if not has_lower and not capitalize:
            reasons.append("Memorable and Pronounceable styles require Lowercase or Uppercase letters enabled.")

        classes = int(has_lower) + int(capitalize) + int(include_number) + int(has_symbols)
        if "pcidss" in targets and not include_number:
            reasons.append("PCI DSS v4.0.1 requires Numbers enabled alongside letters.")
        if "soc2" in targets and classes < 3:
            reasons.append("SOC 2 requires at least 3 character classes — enable at least 3 of Lowercase, Uppercase, Numbers, and Symbols.")
        if "overview" in targets and classes < 3:
            reasons.append(
                "Overview requires at least 3 character classes — enable at least 3 of Lowercase, Uppercase, Numbers, and Symbols."
            )
        if word_count <= 3 and min_length < 16 and not include_number and any(t in targets for t in ("cisa", "ncsc")):
            reasons.append("Use at least 4 words/syllables or set minimum length to 16+ to reliably clear CISA/NCSC targets.")

    return reasons


def describe_target_failures(password: str, required_targets: list[str], guidelines: dict) -> list[str]:
    """Return human-readable reasons why a candidate password failed the selected targets."""
    reasons: list[str] = []
    _, check_groups = evaluate_all_patterns(password)
    failed_patterns = [check["label"] for group in check_groups for check in group["checks"] if not check["passed"]]

    if not required_targets:
        if failed_patterns:
            shown = ", ".join(failed_patterns[:3])
            extra = f" (+{len(failed_patterns) - 3} more)" if len(failed_patterns) > 3 else ""
            reasons.append(f"Failed pattern check: {shown}{extra}")
        return reasons

    if "patterns" in required_targets and failed_patterns:
        shown = ", ".join(failed_patterns[:3])
        extra = f" (+{len(failed_patterns) - 3} more)" if len(failed_patterns) > 3 else ""
        reasons.append(f"Failed pattern check: {shown}{extra}")

    compliance_target_map = (
        ("nist", "NIST SP 800-63B-4", lambda s: s.startswith("NIST")),
        ("owasp", "OWASP", lambda s: s.startswith("OWASP")),
        ("cisa", "CISA", lambda s: s == "CISA"),
        ("ncsc", "NCSC", lambda s: s == "NCSC"),
        ("pcidss", "PCI DSS v4.0.1", lambda s: s == "PCI DSS v4.0.1"),
        ("iso27001", "ISO/IEC 27001:2022", lambda s: s.startswith("ISO/IEC 27001")),
        ("soc2", "SOC 2 (CC6.1 / CC6.2)", lambda s: s.startswith("SOC 2")),
        ("hipaa", "HIPAA Security Rule", lambda s: s.startswith("HIPAA")),
        ("cyberessentials", "UK Cyber Essentials", lambda s: s.startswith("UK Cyber Essentials")),
        ("cis", "CIS Controls v8.1", lambda s: s.startswith("CIS Controls")),
        ("gdpr_nis2", "EU/UK GDPR & NIS2", lambda s: s.startswith("EU/UK GDPR")),
        ("bsi_anssi", "BSI & ANSSI", lambda s: s.startswith("BSI & ANSSI")),
    )
    all_compliance_keys = {k for k, _, _ in compliance_target_map}
    needs_full = any(t in required_targets for t in (*all_compliance_keys, "guessing", "overview"))
    if not needs_full:
        return reasons

    analysis = analyze_password(password, guidelines=guidelines, include_storage_hashes=False)
    compliance = analysis.get("compliance") or []
    for key, label, matcher in compliance_target_map:
        if key in required_targets and any(matcher(item["source"]) and not item["passed"] for item in compliance):
            reasons.append(f"Does not comply with {label}")
    if "guessing" in required_targets:
        ct = analysis.get("crackTimes") or {}
        weak_models = [
            f"{label}: {ct.get(key, 'instant')}"
            for key, label in (
                ("offlineFastHash", "offline fast hash"),
                ("offlineSlowHash", "offline slow hash"),
                ("onlineUnthrottled", "online unthrottled"),
                ("onlineThrottled", "online throttled"),
            )
            if not _is_guessing_time_safe(ct.get(key, ""))
        ]
        if weak_models:
            reasons.append(f"Guessing time too fast ({weak_models[0]})")
    if "overview" in required_targets:
        c = analysis.get("counts") or {}
        length = c.get("length", 0)
        unique = c.get("unique", 0)
        entropy = analysis.get("entropyBits", 0)
        classes = sum(1 for k in ("lowercase", "uppercase", "numbers", "symbols") if c.get(k, 0) > 0)
        ov_fails = []
        if length < 15:
            ov_fails.append(f"length {length} < 15")
        if entropy < 60:
            ov_fails.append(f"entropy {round(entropy)} bits < 60")
        if unique <= max(2, length // 3):
            ov_fails.append("too few unique characters")
        if classes < 3:
            ov_fails.append(f"{classes} character class{'es' if classes == 1 else ''} < 3")
        if ov_fails:
            reasons.append(f"Overview check failed ({', '.join(ov_fails)})")

    return reasons


def _target_violations(password: str, required_targets: list[str], guidelines: dict) -> int:
    """Count how many requested compliance/quality targets fail for this candidate."""
    return len(describe_target_failures(password, required_targets, guidelines))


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


def _parse_req_counts(preferences: list[str], minimums: list | None) -> dict[str, int]:
    order = ("Lowercase", "Uppercase", "Symbols", "Numbers")
    req_counts: dict[str, int] = {}
    mins = minimums or []
    for idx, name in enumerate(order):
        if name in preferences:
            try:
                req = int(mins[idx]) if idx < len(mins) else 0
            except (TypeError, ValueError):
                req = 0
            req_counts[name] = max(0, req)
    return req_counts


def _random_safe_digits(count: int, exclude_ambiguous: bool = False) -> str:
    if count <= 0:
        return ""
    pool = [c for c in string.digits if not (exclude_ambiguous and c in AMBIGUOUS_CHARS)]
    bad_pairs = {"12", "23", "34", "45", "56", "67", "78", "89", "69", "42", "99", "00", "11", "22", "33", "44", "55", "66", "77", "88"}
    for _ in range(20):
        digits = "".join(secrets.choice(pool) for _ in range(count))
        if count == 2 and digits in bad_pairs:
            continue
        return digits
    return "".join(secrets.choice(pool) for _ in range(count))


def _assemble_passphrase(
    word_tokens: list[str],
    draw_extra,
    *,
    separator: str = "-",
    capitalize: bool = True,
    include_number: bool = True,
    min_length: int = 16,
    preferences: list[str] | None = None,
    minimums: list | None = None,
    exclude_ambiguous: bool = False,
) -> str:
    prefs = list(preferences) if preferences else (
        ["Lowercase"]
        + (["Uppercase"] if capitalize else [])
        + (["Symbols"] if separator != " " else [])
        + (["Numbers"] if include_number else [])
    )
    req_counts = _parse_req_counts(prefs, minimums)

    allow_lower = "Lowercase" in prefs
    allow_upper = "Uppercase" in prefs
    allow_numbers = "Numbers" in prefs
    allow_symbols = "Symbols" in prefs

    min_upper = req_counts.get("Uppercase", 0)
    min_lower = req_counts.get("Lowercase", 0)
    min_numbers = req_counts.get("Numbers", 0)
    min_symbols = req_counts.get("Symbols", 0)

    tokens = [t.lower() for t in word_tokens]

    def approx_len(cur: list[str]) -> int:
        sep_len = 1 if (allow_symbols or separator == " ") else 0
        num_len = max(min_numbers, 2 if (allow_numbers and include_number) else 0)
        return sum(len(t) for t in cur) + max(0, len(cur) - 1) * sep_len + num_len + max(0, min_symbols - max(0, len(cur) - 1))

    target_min_len = max(8, min(int(min_length or 16), 128))
    while (approx_len(tokens) < target_min_len or sum(len(t) for t in tokens) < (min_upper + min_lower)) and len(tokens) < 18:
        extra = draw_extra()
        if extra:
            tokens.append(extra.lower())
        else:
            break

    if allow_upper and not allow_lower:
        tokens = [t.upper() for t in tokens]
    elif allow_upper:
        target_caps = max(min_upper, 2 if capitalize else 1)
        cap_indices = set()
        initial_caps = min(len(tokens), max(2 if len(tokens) >= 2 and (capitalize or min_upper >= 2) else 1, min_upper))
        while len(cap_indices) < initial_caps:
            cap_indices.add(secrets.randbelow(len(tokens)))
        tokens = [w.capitalize() if idx in cap_indices else w for idx, w in enumerate(tokens)]
        cur_upper = sum(1 for w in tokens for ch in w if ch.isupper())
        if cur_upper < target_caps:
            mut = [list(w) for w in tokens]
            lower_positions = [(wi, ci) for wi, w in enumerate(mut) for ci, ch in enumerate(w) if ch.islower()]
            secrets.SystemRandom().shuffle(lower_positions)
            for wi, ci in lower_positions[: max(0, target_caps - cur_upper)]:
                mut[wi][ci] = mut[wi][ci].upper()
            tokens = ["".join(w) for w in mut]
    else:
        tokens = [t.lower() for t in tokens]

    digit_target = max(min_numbers, 2 if (allow_numbers and include_number) else 0) if allow_numbers else 0
    if digit_target > 0:
        num_str = _random_safe_digits(digit_target, exclude_ambiguous=exclude_ambiguous)
        insert_pos = 1 + secrets.randbelow(max(1, len(tokens) - 1))
        tokens.insert(insert_pos, num_str)

    sym_pool = [c for c in SAFE_SYMBOLS if not (exclude_ambiguous and c in AMBIGUOUS_CHARS)]
    if not allow_symbols:
        joiner = " " if separator == " " else ""
        return joiner.join(tokens)

    sep_choices = tuple(c for c in ("-", "_", ".", "/", "+", "~", ":", "!", "@", "#", "$") if not (exclude_ambiguous and c in AMBIGUOUS_CHARS))
    if separator == "random":
        out_parts = [tokens[0]]
        for token in tokens[1:]:
            out_parts.append(secrets.choice(sep_choices))
            out_parts.append(token)
        result = "".join(out_parts)
    else:
        active_sep = separator if separator != " " else "-"
        result = active_sep.join(tokens)

    cur_syms = sum(1 for ch in result if not ch.isalnum() and not ch.isspace())
    if cur_syms < min_symbols:
        extra_needed = min_symbols - cur_syms
        extra_syms = "".join(secrets.choice(sym_pool) for _ in range(extra_needed))
        # Insert extra symbols at a separator boundary between words so words remain intact
        boundary = result.find(active_sep) if separator != "random" else next(
            (idx for idx, ch in enumerate(result) if not ch.isalnum() and not ch.isspace()),
            -1,
        )
        insert_at = boundary + 1 if boundary >= 0 else len(result) // 2
        result = result[:insert_at] + extra_syms + result[insert_at:]

    return result


def _generate_memorable_raw(
    word_count=4,
    separator="-",
    capitalize=True,
    include_number=True,
    min_length=16,
    preferences=None,
    minimums=None,
    exclude_ambiguous=False,
):
    word_pool = (
        tuple(w for w in PASSPHRASE_WORDS if not any(ch in AMBIGUOUS_CHARS for ch in w))
        if exclude_ambiguous
        else PASSPHRASE_WORDS
    ) or PASSPHRASE_WORDS
    chosen = []
    used = set()

    def draw_word():
        for _ in range(30):
            w = secrets.choice(word_pool)
            if w not in used:
                used.add(w)
                return w
        return secrets.choice(word_pool)

    while len(chosen) < word_count:
        chosen.append(draw_word())

    return _assemble_passphrase(
        chosen,
        draw_word,
        separator=separator,
        capitalize=capitalize,
        include_number=include_number,
        min_length=min_length,
        preferences=preferences,
        minimums=minimums,
        exclude_ambiguous=exclude_ambiguous,
    )


def _generate_pronounceable_raw(
    word_count=4,
    separator="-",
    capitalize=True,
    include_number=True,
    min_length=16,
    preferences=None,
    minimums=None,
    exclude_ambiguous=False,
):
    cons = "".join(c for c in CONSONANTS if not (exclude_ambiguous and c in AMBIGUOUS_CHARS)) or CONSONANTS
    vows = "".join(c for c in VOWELS if not (exclude_ambiguous and c in AMBIGUOUS_CHARS)) or VOWELS

    def draw_chunk():
        syllables = "".join(secrets.choice(cons) + secrets.choice(vows) for _ in range(2))
        if secrets.randbelow(2) == 1:
            syllables += secrets.choice(cons)
        return syllables

    chunks = [draw_chunk() for _ in range(word_count)]
    return _assemble_passphrase(
        chunks,
        draw_chunk,
        separator=separator,
        capitalize=capitalize,
        include_number=include_number,
        min_length=min_length,
        preferences=preferences,
        minimums=minimums,
        exclude_ambiguous=exclude_ambiguous,
    )


def _draw_raw_candidate(config: dict) -> str:
    mode = config.get("mode", "random")
    if mode == "memorable":
        return _generate_memorable_raw(
            word_count=config.get("word_count", 4),
            separator=config.get("separator", "-"),
            capitalize=config.get("capitalize", True),
            include_number=config.get("include_number", True),
            min_length=config.get("length", 16),
            preferences=config.get("preferences"),
            minimums=config.get("minimums"),
            exclude_ambiguous=config.get("exclude_ambiguous", False),
        )
    if mode == "pronounceable":
        return _generate_pronounceable_raw(
            word_count=config.get("word_count", 4),
            separator=config.get("separator", "-"),
            capitalize=config.get("capitalize", True),
            include_number=config.get("include_number", True),
            min_length=config.get("length", 16),
            preferences=config.get("preferences"),
            minimums=config.get("minimums"),
            exclude_ambiguous=config.get("exclude_ambiguous", False),
        )
    return _generate_random_raw(
        length=config["length"],
        preferences=config["preferences"],
        minimums=config["minimums"],
        exclude_ambiguous=config.get("exclude_ambiguous", False),
    )


def iter_generate_candidate(config: dict, guidelines: dict | None = None, max_local_attempts: int = 20):
    """Yield live compliance-rejection records while drawing a compliant candidate password."""
    required_targets = config.get("required_targets") or []
    active_guidelines = guidelines if guidelines is not None else (get_guidelines() if required_targets else {})
    best_password = ""
    best_fail_count = 999
    last_reasons: list[str] = []

    for local_idx in range(1, max_local_attempts + 1):
        candidate = _draw_raw_candidate(config)
        reasons = describe_target_failures(candidate, required_targets, active_guidelines)
        if not reasons:
            yield {
                "event": "candidate_ready",
                "password": candidate,
                "local_attempts": local_idx,
                "compliant": True,
            }
            return

        last_reasons = reasons
        if len(reasons) < best_fail_count:
            best_fail_count = len(reasons)
            best_password = candidate

        yield {
            "event": "candidate_rejected",
            "level": "fail",
            "password": candidate,
            "reasons": reasons,
            "message": f"FAIL compliance check: {candidate} — {'; '.join(reasons)}",
        }

    # If strict targets were explicitly required and none of the candidates passed, fail fast rather than
    # sending a non-compliant password to external rainbow-table sites.
    if required_targets:
        yield {
            "event": "candidate_exhausted",
            "reasons": last_reasons,
            "password": best_password,
        }
        return

    yield {
        "event": "candidate_ready",
        "password": best_password,
        "local_attempts": max_local_attempts,
        "compliant": False,
    }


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

    best = ""
    for item in iter_generate_candidate(config):
        if item["event"] == "candidate_ready":
            return item["password"]
        if item["event"] == "candidate_exhausted":
            best = item.get("password") or ""
    return best


def generate_password_until_clear(
    config,
    selected_hash_ids,
    stop_on_match=True,
    selected_site_ids=None,
    max_attempts=MAX_GENERATION_ATTEMPTS,
    max_seconds=None,
):
    attempts = []
    site_health = {}
    deadline = (time.monotonic() + float(max_seconds)) if max_seconds else None

    for attempt_number in range(1, max(1, int(max_attempts)) + 1):
        if deadline is not None:
            remaining = deadline - time.monotonic()
            if remaining <= 0.25:
                break
        else:
            remaining = None

        passwordGenerated = generate_candidate(config)
        if not passwordGenerated:
            break
        lookup = lookup_hashes(
            compute_hashes(passwordGenerated),
            selected_hash_ids,
            stop_on_match=stop_on_match,
            selected_site_ids=selected_site_ids,
            site_health=site_health,
            max_seconds=remaining,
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
