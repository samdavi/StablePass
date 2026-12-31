/** Game data, curated RockYou wordlist, and browser-side MD5/SHA hashing helpers. */

export type PipelineStepItem = {
  id: string
  order: number
  title: string
  subtitle: string
  example: string
  iconName: "computer" | "hash" | "vault"
  badge: string
  annotation: string
}

export const STORAGE_PIPELINE_STEPS: PipelineStepItem[] = [
  {
    id: "type",
    order: 1,
    title: "You type your password",
    subtitle: "Your computer sends it over HTTPS.",
    example: 'User: Sam Davies  |  Plaintext: "sunshine"',
    iconName: "computer",
    badge: "Step 1",
    annotation: "Only exists briefly in memory while signing up.",
  },
  {
    id: "hash",
    order: 2,
    title: "Server turns it into a hash",
    subtitle: "Scrambled into a one-way fingerprint.",
    example: "SHA-256: 8b4f9c2a7e1d0f4a6b9c8d3e2f1a0b7c4e9d1a2f",
    iconName: "hash",
    badge: "Step 2",
    annotation: "One-way blender: you can't un-blend a hash back into text.",
  },
  {
    id: "store",
    order: 3,
    title: "Username & hash are saved in the database",
    subtitle: "Original password is thrown away.",
    example: "DB Row: [ Sam Davies | 8b4f9c2a7e1d0f4a6b9c8d3e2f1a0b7c ]",
    iconName: "vault",
    badge: "Step 3",
    annotation: "Even website staff can't see your real password.",
  },
]

/** Initial scrambled order for Level 1 so the puzzle is immediately engaging. */
export const INITIAL_SCRAMBLED_PIPELINE = ["store", "type", "hash"]

export type RockYouEntry = {
  password: string
  rank: number
  category: string
}

/**
 * Curated top leaked passwords from rockyou.txt and major breach corpuses.
 * Used for instant, zero-latency Level 2 gameplay.
 */
const ROCKYOU_RAW: [string, number, string][] = [
  ["123456", 1, "Numeric sequence"],
  ["12345", 2, "Numeric sequence"],
  ["123456789", 3, "Numeric sequence"],
  ["password", 4, "Classic cliché"],
  ["iloveyou", 5, "Romance / phrase"],
  ["princess", 6, "Nickname / title"],
  ["1234567", 7, "Numeric sequence"],
  ["rockyou", 8, "Site name reuse"],
  ["12345678", 9, "Numeric sequence"],
  ["abc123", 10, "Alphabet + digits"],
  ["nicole", 11, "First name"],
  ["daniel", 12, "First name"],
  ["babygirl", 13, "Nickname"],
  ["monkey", 14, "Animal / pet"],
  ["lovely", 15, "Common word"],
  ["jessica", 16, "First name"],
  ["654321", 17, "Reverse digits"],
  ["michael", 18, "First name"],
  ["ashley", 19, "First name"],
  ["qwerty", 20, "Keyboard walk"],
  ["111111", 21, "Repeated digits"],
  ["iloveu", 22, "Text-speak"],
  ["000000", 23, "Repeated digits"],
  ["michelle", 24, "First name"],
  ["tigger", 25, "Pop culture / pet"],
  ["sunshine", 26, "Nature word"],
  ["chocolate", 27, "Food"],
  ["password1", 28, "Policy-mask cliché"],
  ["soccer", 29, "Sports"],
  ["anthony", 30, "First name"],
  ["friends", 31, "Pop culture"],
  ["butterfly", 32, "Nature word"],
  ["purple", 33, "Colour"],
  ["angel", 34, "Common word"],
  ["jordan", 35, "First name / sports"],
  ["liverpool", 36, "Football club"],
  ["justin", 37, "First name"],
  ["loveme", 38, "Romance / phrase"],
  ["fuckyou", 39, "Frustration"],
  ["123123", 40, "Repeated pattern"],
  ["football", 41, "Sports"],
  ["secret", 42, "Classic cliché"],
  ["andrea", 43, "First name"],
  ["carlos", 44, "First name"],
  ["jennifer", 45, "First name"],
  ["joshua", 46, "First name"],
  ["bubbles", 47, "Common word"],
  ["1234567890", 48, "Number row walk"],
  ["superman", 49, "Pop culture"],
  ["hannah", 50, "First name"],
  ["amanda", 51, "First name"],
  ["loveyou", 52, "Romance / phrase"],
  ["pretty", 53, "Common word"],
  ["basketball", 54, "Sports"],
  ["andrew", 55, "First name"],
  ["angels", 56, "Common word"],
  ["tweety", 57, "Pop culture"],
  ["flower", 58, "Nature word"],
  ["playboy", 59, "Pop culture"],
  ["hello", 60, "Greeting"],
  ["elizabeth", 61, "First name"],
  ["hottie", 62, "Slang"],
  ["tinkerbell", 63, "Pop culture"],
  ["charlie", 64, "First name / pet"],
  ["samantha", 65, "First name"],
  ["barbie", 66, "Pop culture"],
  ["chelsea", 67, "Football club / name"],
  ["lovers", 68, "Romance"],
  ["teamo", 69, "Spanish phrase"],
  ["jasmine", 70, "First name"],
  ["brandon", 71, "First name"],
  ["666666", 72, "Repeated digits"],
  ["shadow", 73, "Pet / word"],
  ["melissa", 74, "First name"],
  ["eminem", 75, "Music artist"],
  ["matthew", 76, "First name"],
  ["robert", 77, "First name"],
  ["danielle", 78, "First name"],
  ["forever", 79, "Common word"],
  ["family", 80, "Family word"],
  ["jonathan", 81, "First name"],
  ["987654321", 82, "Reverse digits"],
  ["computer", 83, "Tech word"],
  ["whatever", 84, "Common word"],
  ["dragon", 85, "Fantasy word"],
  ["vanessa", 86, "First name"],
  ["cookie", 87, "Food / pet"],
  ["naruto", 88, "Anime"],
  ["summer", 89, "Season"],
  ["sweety", 90, "Nickname"],
  ["spongebob", 91, "Cartoon"],
  ["joseph", 92, "First name"],
  ["junior", 93, "Nickname"],
  ["softball", 94, "Sports"],
  ["taylor", 95, "First name"],
  ["yellow", 96, "Colour"],
  ["daniela", 97, "First name"],
  ["lauren", 98, "First name"],
  ["mickey", 99, "Cartoon"],
  ["princesa", 100, "Spanish word"],
  ["admin", 112, "Default credential"],
  ["letmein", 118, "Classic cliché"],
  ["welcome", 124, "Default credential"],
  ["qwerty123", 131, "Keyboard walk + digits"],
  ["password123", 135, "Classic cliché + digits"],
  ["batman", 142, "Pop culture"],
  ["master", 148, "Classic cliché"],
  ["starwars", 155, "Pop culture"],
  ["pokemon", 162, "Pop culture"],
  ["arsenal", 174, "Football club"],
  ["manchester", 181, "Football club / city"],
  ["baseball", 188, "Sports"],
  ["trustno1", 195, "Pop culture"],
  ["passw0rd", 204, "L33tspeak cliché"],
  ["p@ssw0rd", 210, "L33tspeak cliché"],
  ["qwertyuiop", 218, "Keyboard walk"],
  ["asdfghjkl", 225, "Keyboard walk"],
  ["zxcvbnm", 231, "Keyboard walk"],
  ["1q2w3e4r", 239, "Vertical keyboard walk"],
  ["1qaz2wsx", 244, "Vertical keyboard walk"],
  ["admin123", 252, "Default credential"],
  ["welcome1", 260, "Default credential"],
  ["changeme", 271, "Default credential"],
  ["minecraft", 285, "Gaming"],
  ["harrypotter", 294, "Pop culture"],
  ["freedom", 310, "Common word"],
  ["pepper", 322, "Pet / food"],
  ["ginger", 335, "Pet / colour"],
  ["buster", 348, "Pet name"],
  ["hunter", 360, "First name / word"],
  ["ranger", 374, "Common word"],
  ["soccer1", 390, "Sports"],
  ["hello123", 412, "Greeting + digits"],
  ["test123", 428, "Default credential"],
  ["1234", 440, "Numeric sequence"],
  ["112233", 455, "Repeated pairs"],
  ["121212", 468, "Repeated pairs"],
  ["7777777", 482, "Repeated digits"],
  ["888888", 495, "Repeated digits"],
  ["winter", 510, "Season"],
  ["spring", 522, "Season"],
  ["autumn", 538, "Season"],
  ["coffee", 550, "Food / drink"],
  ["pizza", 564, "Food"],
  ["london", 580, "City"],
  ["password!", 595, "Policy-mask cliché"],
  ["password123!", 610, "Policy-mask cliché"],
  ["letmein1", 625, "Classic cliché"],
  ["iloveyou1", 640, "Romance + digit"],
  ["football1", 655, "Sports + digit"],
  ["dragon123", 670, "Fantasy + digits"],
  ["monkey123", 685, "Animal + digits"],
  ["sunshine1", 700, "Nature + digit"],
  ["qazwsx", 715, "Keyboard walk"],
  ["asdfgh", 730, "Keyboard walk"],
  ["abcdef", 745, "Alphabet sequence"],
  ["123qwe", 760, "Keyboard combo"],
  ["qwe123", 775, "Keyboard combo"],
  ["pass", 790, "Short cliché"],
  ["root", 810, "Default credential"],
  ["guest", 825, "Default credential"],
  ["orange", 840, "Colour / fruit"],
  ["banana", 855, "Food"],
  ["rainbow", 870, "Nature word"],
  ["unicorn", 885, "Fantasy word"],
  ["diamond", 900, "Common word"],
  ["harley", 915, "Brand / pet"],
  ["mustang", 930, "Car"],
  ["ferrari", 945, "Car"],
  ["corvette", 960, "Car"],
  ["ninja", 975, "Common word"],
  ["silver", 990, "Colour"],
]

const ROCKYOU_MAP = new Map<string, RockYouEntry>(
  ROCKYOU_RAW.map(([password, rank, category]) => [password.toLowerCase(), { password, rank, category }])
)

export function lookupRockYou(input: string): RockYouEntry | null {
  const cleaned = input.trim().toLowerCase()
  if (!cleaned) {
    return null
  }
  return ROCKYOU_MAP.get(cleaned) ?? null
}

export const ROCKYOU_SAMPLE_TICKER = [
  "123456",
  "password",
  "iloveyou",
  "qwerty",
  "monkey",
  "dragon",
  "sunshine",
  "football",
  "letmein",
  "princess",
  "rockyou",
  "chocolate",
  "baseball",
  "superman",
  "shadow",
  "liverpool",
  "123456789",
  "abc123",
  "welcome",
  "pokemon",
]

export type MysteryHashOption = {
  id: string
  label: string
  hashType: "MD5" | "SHA-1"
  hash: string
  hint: string
}

export const MYSTERY_HASHES: MysteryHashOption[] = [
  {
    id: "m1",
    label: "Mystery MD5 #1",
    hashType: "MD5",
    hash: "5f4dcc3b5aa765d61d8327deb882cf99",
    hint: "The single most cliché English word used as a password.",
  },
  {
    id: "m2",
    label: "Mystery MD5 #2",
    hashType: "MD5",
    hash: "e10adc3949ba59abbe56e057f20f883e",
    hint: "Six digits in a row.",
  },
  {
    id: "m3",
    label: "Mystery SHA-1 #3",
    hashType: "SHA-1",
    hash: "b1b3773a05c0ed0176787a4f1574ff0075f7521e",
    hint: "Top-left row of your keyboard!",
  },
  {
    id: "m4",
    label: "Mystery MD5 #4",
    hashType: "MD5",
    hash: "d0763edaa9d9bd2a9516280e9044d885",
    hint: "A friendly tree-swinging animal from RockYou.",
  },
]

export type HackerBaitCard = {
  id: string
  password: string
  bucket: "cracked" | "safe"
  category: string
  patternTag: string
  explanation: string
}

export const HACKER_BAIT_CARDS: HackerBaitCard[] = [
  {
    id: "bait-1",
    password: "Spring2026!",
    bucket: "cracked",
    category: "Structural & Policy Masks",
    patternTag: "Corporate Season Mask",
    explanation: "Title-case Season + Year + '!' is the #1 template password crackers test first.",
  },
  {
    id: "bait-2",
    password: "Velvet-48-Quartz-ember",
    bucket: "safe",
    category: "Overview · Length & Entropy",
    patternTag: "Random Passphrase (NCSC / NIST)",
    explanation: "22 characters of unrelated random words + number — passes NIST, OWASP, CISA & NCSC with high entropy.",
  },
  {
    id: "bait-3",
    password: "1qaz2wsx3edc",
    bucket: "cracked",
    category: "Keyboard & Spatial Patterns",
    patternTag: "Vertical QWERTY Walk",
    explanation: "Looks random at a glance, but it just walks down 3 columns of a QWERTY keyboard.",
  },
  {
    id: "bait-4",
    password: "drowssap123",
    bucket: "cracked",
    category: "Word Mutations & Cracking Rules",
    patternTag: "Reversed Word + Digits",
    explanation: "'password' backwards + '123'. Crackers automatically test reversed dictionary words and l33tspeak.",
  },
  {
    id: "bait-5",
    password: "December2026!",
    bucket: "cracked",
    category: "Calendar & Seasonal Patterns",
    patternTag: "Month + Year Rotation",
    explanation: "Months paired with the current year are among the fastest corporate rotation passwords to guess.",
  },
  {
    id: "bait-6",
    password: "Q&+6yeF_8:3@JEEU!k4m",
    bucket: "safe",
    category: "Overview · Character Classes",
    patternTag: "20-Char Random (All 4 Classes)",
    explanation: "20 truly random characters across lowercase, uppercase, numbers, and symbols — centuries offline.",
  },
  {
    id: "bait-7",
    password: "NetflixPass1!",
    bucket: "cracked",
    category: "Contextual & Service Patterns",
    patternTag: "Site Name Reuse",
    explanation: "Using the service or app name with 'Pass1!' is trivial for targeted credential attacks.",
  },
  {
    id: "bait-8",
    password: "liverpool99",
    bucket: "cracked",
    category: "Cultural & Personal Patterns",
    patternTag: "Football Club + Digits",
    explanation: "Famous sports teams, pet names, and pop-culture words sit near the top of RockYou.",
  },
  {
    id: "bait-9",
    password: "3141592653",
    bucket: "cracked",
    category: "Mathematical & Statistical Checks",
    patternTag: "Pi Constant / Low Variety",
    explanation: "Digits of Pi with only numbers — low character variety and checked instantly by math wordlists.",
  },
  {
    id: "bait-10",
    password: "P@ssw0rd!",
    bucket: "cracked",
    category: "Compliance · NIST / OWASP / CISA",
    patternTag: "Short + L33tspeak Cliché",
    explanation: "Only 9 characters (fails 15+ single-factor guidance) and uses predictable '@' / '0' swaps.",
  },
  {
    id: "bait-11",
    password: "aB3!k9",
    bucket: "cracked",
    category: "Guessing Time · Offline Fast Hash",
    patternTag: "Too Short (6 Chars)",
    explanation: "Even with all 4 character classes, 6 characters can be brute-forced in milliseconds offline.",
  },
  {
    id: "bait-12",
    password: "Bequm-73-Nopim-jereb-Sisu!",
    bucket: "safe",
    category: "Guessing Time · All 4 Models",
    patternTag: "26-Char Pronounceable Random",
    explanation: "26 characters of non-dictionary syllables + number & symbol — resilient across online & offline models.",
  },
]

/** Pure-JS RFC 1321 MD5 implementation (UTF-8) for instant browser verification in Level 3. */
export function md5Hex(input: string): string {
  const bytes = new TextEncoder().encode(input)
  const bitLen = bytes.length * 8
  const withPaddingLen = (((bytes.length + 8) >> 6) + 1) * 64
  const buffer = new Uint8Array(withPaddingLen)
  buffer.set(bytes)
  buffer[bytes.length] = 0x80
  const view = new DataView(buffer.buffer)
  view.setUint32(withPaddingLen - 8, bitLen >>> 0, true)
  view.setUint32(withPaddingLen - 4, Math.floor(bitLen / 0x100000000) >>> 0, true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ]
  const K = new Uint32Array(64)
  for (let i = 0; i < 64; i += 1) {
    K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0
  }

  for (let offset = 0; offset < withPaddingLen; offset += 64) {
    const M = new Uint32Array(16)
    for (let j = 0; j < 16; j += 1) {
      M[j] = view.getUint32(offset + j * 4, true)
    }
    let A = a0
    let B = b0
    let C = c0
    let D = d0
    for (let i = 0; i < 64; i += 1) {
      let F = 0
      let g = 0
      if (i < 16) {
        F = (B & C) | (~B & D)
        g = i
      } else if (i < 32) {
        F = (D & B) | (~D & C)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        F = B ^ C ^ D
        g = (3 * i + 5) % 16
      } else {
        F = C ^ (B | ~D)
        g = (7 * i) % 16
      }
      const sum = (F + A + K[i] + M[g]) >>> 0
      A = D
      D = C
      C = B
      const rot = (sum << s[i]) | (sum >>> (32 - s[i]))
      B = (B + rot) >>> 0
    }
    a0 = (a0 + A) >>> 0
    b0 = (b0 + B) >>> 0
    c0 = (c0 + C) >>> 0
    d0 = (d0 + D) >>> 0
  }

  const out = new DataView(new ArrayBuffer(16))
  out.setUint32(0, a0, true)
  out.setUint32(4, b0, true)
  out.setUint32(8, c0, true)
  out.setUint32(12, d0, true)
  return Array.from(new Uint8Array(out.buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

export async function shaHex(algorithm: "SHA-1" | "SHA-256", input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest(algorithm, bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

const HEX_ALPHABET = "0123456789abcdef"

/**
 * Deterministic character-by-character morph from plaintext into a hex hash string.
 * t in [0, 1]: 0 = pure plaintext, 0..1 = characters lock into hex one-by-one with live hex scrambling, 1 = target hash.
 */
export function morphTextToHash(plain: string, targetHash: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t))
  if (clamped <= 0.02) return plain
  const hashSlice = targetHash.slice(0, 14)
  if (clamped >= 0.98) return `${hashSlice}…`

  const len = Math.round(plain.length + (hashSlice.length - plain.length) * clamped)
  const lockedCount = Math.floor(clamped * hashSlice.length)
  const tick = Math.floor(clamped * 36)
  let out = ""
  for (let i = 0; i < len; i += 1) {
    if (i < lockedCount) {
      out += hashSlice[i] ?? "a"
    } else if (i < plain.length && clamped < 0.35) {
      out += plain[i]
    } else {
      const idx = (i * 7 + tick * 5 + plain.charCodeAt(i % Math.max(1, plain.length))) % HEX_ALPHABET.length
      out += HEX_ALPHABET[idx]
    }
  }
  return out
}
