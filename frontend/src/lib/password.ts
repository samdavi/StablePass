export type CharacterPreference = "Lowercase" | "Uppercase" | "Symbols" | "Numbers"

export type GenerateSettings = {
  length: number
  preferences: CharacterPreference[]
  minimums: Record<CharacterPreference, number>
}

export function passwordStrength(password: string) {
  const lowercase = /[a-z]/.test(password)
  const uppercase = /[A-Z]/.test(password)
  const symbol = /[^A-Za-z0-9]/.test(password)
  const number = /\d/.test(password)

  if (lowercase && uppercase && symbol && number && password.length >= 15) {
    return "Strong Password"
  }
  if (lowercase && uppercase && (symbol || number) && password.length >= 8) {
    return "Medium Password"
  }
  if ((lowercase || uppercase) && (symbol || number) && password.length >= 8) {
    return "Bad Password"
  }
  return "Very Bad Password"
}

export function previewPasswordFromSettings(length: number, preferences: CharacterPreference[]) {
  if (!preferences.length) return ""
  const sample = `${preferences.includes("Lowercase") ? "a" : ""}${preferences.includes("Uppercase") ? "A" : ""}${preferences.includes("Symbols") ? "!" : ""}${preferences.includes("Numbers") ? "1" : ""}`
  return sample.padEnd(length, preferences.includes("Lowercase") ? "a" : sample[0] || "a")
}

export function strengthTone(strength: string) {
  if (strength === "NA" || strength === "N/A" || strength === "missing") {
    return "text-muted-foreground"
  }
  if (strength === "Strong Password") return "text-emerald-600 dark:text-emerald-400"
  if (strength === "Medium Password") return "text-amber-600 dark:text-amber-400"
  return "text-destructive"
}

export type StrengthReason = {
  ok: boolean
  text: string
}

function characterFlags(password: string) {
  return {
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    symbols: /[^A-Za-z0-9]/.test(password),
    numbers: /\d/.test(password),
  }
}

export function passwordStrengthReasons(password: string): StrengthReason[] {
  const flags = characterFlags(password)
  const length = password.length
  return [
    {
      ok: length >= 15,
      text:
        length >= 15
          ? `${length} characters — long enough for a password used on its own`
          : `${length} character${length === 1 ? "" : "s"} — shorter than 15, so length is missing`,
    },
    {
      ok: flags.lowercase,
      text: flags.lowercase ? "Includes lowercase letters" : "Missing lowercase letters",
    },
    {
      ok: flags.uppercase,
      text: flags.uppercase ? "Includes uppercase letters" : "Missing uppercase letters",
    },
    {
      ok: flags.symbols,
      text: flags.symbols ? "Includes symbols" : "Missing symbols",
    },
    {
      ok: flags.numbers,
      text: flags.numbers ? "Includes numbers" : "Missing numbers",
    },
  ]
}

export function settingsStrengthReasons(
  length: number,
  preferences: CharacterPreference[],
  minimums: Record<CharacterPreference, number>
): StrengthReason[] {
  const selected = new Set(preferences)
  return [
    {
      ok: length >= 15,
      text:
        length >= 15
          ? `${length} characters selected — long enough for a password used on its own`
          : `${length} characters selected — shorter than 15, so length is missing`,
    },
    ...(["Lowercase", "Uppercase", "Symbols", "Numbers"] as CharacterPreference[]).map((option) => {
      const enabled = selected.has(option)
      const minimum = enabled ? minimums[option] : 0
      if (!enabled) {
        return { ok: false, text: `Missing ${option.toLowerCase()} — that character type is turned off` }
      }
      if (minimum < 1) {
        return {
          ok: false,
          text: `${option} is allowed, but the minimum is 0 so a generated password might omit it`,
        }
      }
      return { ok: true, text: `Includes ${option.toLowerCase()} (minimum ${minimum})` }
    }),
  ]
}

export const recommendedSettings: GenerateSettings = {
  length: 15,
  preferences: ["Lowercase", "Uppercase", "Symbols", "Numbers"],
  minimums: {
    Lowercase: 1,
    Uppercase: 1,
    Symbols: 1,
    Numbers: 1,
  },
}

export const recommendedSettingsSource = {
  label: "NIST / OWASP",
  summary:
    "NIST SP 800-63B and OWASP recommend at least 15 characters when a password is used on its own.",
}

export type PasswordLayoutRow = {
  character: string
  type: string
}

export function classifyPasswordCharacter(character: string) {
  if (/[a-z]/.test(character)) return "Lowercase"
  if (/[A-Z]/.test(character)) return "Uppercase"
  if (/\d/.test(character)) return "Number"
  if (/\s/.test(character)) return "Space"
  return "Symbol"
}

export function passwordLayoutRows(layout: string[] | undefined, password: string): PasswordLayoutRow[] {
  const types = layout ?? []
  const characters = Array.from(password)
  if (!types.length) {
    return characters.map((character) => ({
      character,
      type: classifyPasswordCharacter(character),
    }))
  }
  return types.map((type, index) => ({
    character: characters[index] ?? "",
    type,
  }))
}

export function formatPasswordLayoutLines(layout: string[] | undefined, password: string) {
  const rows = passwordLayoutRows(layout, password)
  if (!rows.length) {
    return ["-"]
  }
  return rows.map((row, index) =>
    row.character ? `${index + 1}. ${row.character} ${row.type}` : `${index + 1}. ${row.type}`
  )
}
