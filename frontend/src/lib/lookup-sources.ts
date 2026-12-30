import type { LookupSite } from "@/lib/api"

export function publicLookupSourceNames(sites: LookupSite[]) {
  const names: string[] = []
  for (const site of sites) {
    const name = site.name.startsWith("Gromweb") ? "Gromweb" : site.name
    if (!names.includes(name)) {
      names.push(name)
    }
  }
  return names
}

export function formatLookupSourceList(names: string[]) {
  if (!names.length) {
    return "the current public leak and rainbow-table sources"
  }
  if (names.length === 1) {
    return names[0]
  }
  if (names.length === 2) {
    return `${names[0]} and ${names[1]}`
  }
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`
}
