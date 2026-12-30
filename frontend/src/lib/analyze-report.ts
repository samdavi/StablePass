import type { AnalyzeResult } from "@/lib/api"
import { formatPasswordLayoutLines } from "@/lib/password"

function dash(value?: string | number | null) {
  if (value === 0) {
    return "0"
  }
  if (value === undefined || value === null || value === "") {
    return "-"
  }
  return String(value)
}

function yesNo(value?: boolean) {
  if (value === undefined) {
    return "-"
  }
  return value ? "Yes" : "No"
}

export function formatAnalyzeReport(result: AnalyzeResult, password: string, salt = "", pepper = "") {
  const lines = [
    `Password: ${password || result.password || "-"}`,
    `Password Strength: ${result.passwordstrength || "-"}`,
    `Strong: ${yesNo(result.strong)}`,
    `Entropy bits: ${dash(result.entropyBits)}`,
    `Charset size: ${dash(result.charsetSize)}`,
    salt ? `Salt: ${salt}` : "Salt: -",
    pepper ? `Pepper: ${pepper}` : "Pepper: -",
    "",
    "-- Overview --",
    `Length: ${dash(result.counts?.length)}`,
    `Unique characters: ${dash(result.counts?.unique)}`,
    `UTF-8 bytes: ${dash(result.counts?.bytesUtf8)}`,
    `Lowercase: ${dash(result.counts?.lowercase)}`,
    `Uppercase: ${dash(result.counts?.uppercase)}`,
    `Numbers: ${dash(result.counts?.numbers)}`,
    `Symbols: ${dash(result.counts?.symbols)}`,
    `Spaces: ${dash(result.counts?.spaces)}`,
    `Unicode: ${dash(result.counts?.unicode)}`,
    "",
    "-- Findings --",
    `Common / RockYou password: ${result.findings?.commonPassword ? `Yes (${result.findings.commonPasswordMatch || "matched"})` : "No"}`,
    `Sequence: ${result.findings?.sequence || "None"}`,
    `Keyboard walk: ${result.findings?.keyboardWalk || "None"}`,
    `Repeated block: ${result.findings?.repeated || "None"}`,
    `Date or year: ${yesNo(result.findings?.dateLike)}`,
    `L33tspeak substitution: ${yesNo(result.findings?.leetSpeak)}`,
    `Family / personal name: ${result.findings?.familyMatch || "None"}`,
    `Pet name: ${result.findings?.petMatch || "None"}`,
    `Sports / fandom: ${result.findings?.fansMatch || "None"}`,
    `Fantasy / cliché word: ${result.findings?.fantasyMatch || "None"}`,
    `Common dictionary word: ${result.findings?.commonWordMatch || "None"}`,
    `Digits only: ${yesNo(result.findings?.onlyDigits)}`,
    "",
    "-- Compliance --",
    ...(result.compliance?.length
      ? result.compliance.map((item) => `${item.passed ? "PASS" : "FAIL"} · ${item.source}: ${item.rule} — ${item.detail}`)
      : ["-"]),
    "",
    "-- Recommendations --",
    ...(result.recommendations?.length ? result.recommendations.map((tip) => `- ${tip}`) : ["-"]),
    "",
    "-- Guessing time --",
    `Online, throttled: ${dash(result.crackTimes?.onlineThrottled)}`,
    `Online, unthrottled: ${dash(result.crackTimes?.onlineUnthrottled)}`,
    `Offline fast hash: ${dash(result.crackTimes?.offlineFastHash)}`,
    `Offline slow hash: ${dash(result.crackTimes?.offlineSlowHash)}`,
    "",
    "-- Hashes --",
    ...(result.hashes?.length ? result.hashes.map((row) => `${row.label}: ${row.value || "-"}`) : ["-"]),
  ]

  if (result.saltPepperHashes?.length) {
    lines.push("", "-- Salt and pepper hashes --")
    for (const item of result.saltPepperHashes) {
      lines.push(item.label)
      lines.push(`SHA-256: ${item.sha256 || "-"}`)
      lines.push(`SHA-512: ${item.sha512 || "-"}`)
      if (item.hmacSha256) {
        lines.push(`HMAC-SHA256: ${item.hmacSha256}`)
      }
    }
  }

  lines.push(
    "",
    "-- Password storage hashes --",
    `PBKDF2: ${result.storageHashes?.pbkdf2?.hash || "-"}`,
    `scrypt: ${result.storageHashes?.scrypt?.hash || "-"}`,
    `Argon2id: ${result.storageHashes?.argon2id?.hash || "-"}`,
    `bcrypt: ${result.storageHashes?.bcrypt?.hash || "-"}`,
    "",
    "-- Encodings and layout --",
    `UTF-8 hex: ${dash(result.encodings?.utf8Hex)}`,
    `Base64: ${dash(result.encodings?.base64)}`,
    ...formatPasswordLayoutLines(result.layout, password || result.password || "")
  )

  return lines.join("\r\n")
}
