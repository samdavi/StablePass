const STORAGE_KEY = "stablepass-lookup-sites"
const CATALOG_KEY = "stablepass-lookup-sites-catalog"
const PREVIOUS_SITE_IDS = ["hibp", "weakpass", "gromweb_md5", "gromweb_sha1", "hashdecryption", "crackcrypt", "ntlmpw"]

export function readStoredLookupSites(availableIds: string[]) {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    const catalogRaw = sessionStorage.getItem(CATALOG_KEY)
    const parsedCatalog = catalogRaw ? (JSON.parse(catalogRaw) as unknown) : PREVIOUS_SITE_IDS
    const previousIds = Array.isArray(parsedCatalog)
      ? parsedCatalog.filter((item): item is string => typeof item === "string")
      : PREVIOUS_SITE_IDS
    sessionStorage.setItem(CATALOG_KEY, JSON.stringify(availableIds))
    if (!raw) {
      return [...availableIds]
    }
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return [...availableIds]
    }
    const allowed = new Set(availableIds)
    const selected = parsed.filter((item): item is string => typeof item === "string" && allowed.has(item))
    const newlyAdded = availableIds.filter((id) => !previousIds.includes(id) && !selected.includes(id))
    return [...selected, ...newlyAdded]
  } catch {
    return [...availableIds]
  }
}

export function storeLookupSites(siteIds: string[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(siteIds))
  } catch {
    // Session persistence is optional.
  }
}
