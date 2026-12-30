import { createContext, useContext, useEffect, useState, type ReactNode } from "react"

import { loadBootstrap, readInlineBootstrap, type BootstrapData, type HashType, type LookupSite } from "@/lib/api"

const FALLBACK_HASH_TYPES: HashType[] = [
  { id: "md5", label: "MD5", common: true },
  { id: "sha1", label: "SHA-1", common: true },
  { id: "sha256", label: "SHA-256", common: true },
  { id: "sha512", label: "SHA-512", common: true },
  { id: "ntlm", label: "NTLM", common: true },
  { id: "md4", label: "MD4", common: false },
  { id: "sha224", label: "SHA-224", common: false },
  { id: "sha384", label: "SHA-384", common: false },
  { id: "sha3_224", label: "SHA3-224", common: false },
  { id: "sha3_256", label: "SHA3-256", common: false },
  { id: "sha3_384", label: "SHA3-384", common: false },
  { id: "sha3_512", label: "SHA3-512", common: false },
  { id: "blake2s", label: "BLAKE2s", common: false },
  { id: "blake2b", label: "BLAKE2b", common: false },
]

const FALLBACK_LOOKUP_SITES: LookupSite[] = [
  { id: "hibp", name: "Have I Been Pwned", hashTypes: ["sha1", "ntlm"] },
  { id: "weakpass", name: "Weakpass", hashTypes: ["md5", "sha1", "sha256", "sha512", "ntlm"] },
  { id: "gromweb_md5", name: "Gromweb MD5", hashTypes: ["md5"] },
  { id: "gromweb_sha1", name: "Gromweb SHA-1", hashTypes: ["sha1"] },
  { id: "hashdecryption", name: "HashDecryption", hashTypes: ["md5", "sha256", "md4"] },
  { id: "crackcrypt", name: "CrackCrypt", hashTypes: ["md5", "sha1", "ntlm", "sha256", "sha512"] },
  { id: "ntlmpw", name: "NTLM.PW", hashTypes: ["md5", "sha256", "ntlm"] },
]

const FALLBACK_BOOTSTRAP: BootstrapData = {
  csrfToken: "",
  hashTypes: FALLBACK_HASH_TYPES,
  lookupSites: FALLBACK_LOOKUP_SITES,
  showPerformanceNotice: false,
  maxGenerationAttempts: 10,
}

type BootstrapContextValue = BootstrapData & { ready: boolean }

const BootstrapContext = createContext<BootstrapContextValue | null>(null)

export function BootstrapProvider({ children }: { children: ReactNode }) {
  const inline = readInlineBootstrap()
  const hasInlineBootstrap = Boolean(inline)
  const [data, setData] = useState<BootstrapData>(
    inline
      ? { ...inline, lookupSites: inline.lookupSites?.length ? inline.lookupSites : FALLBACK_LOOKUP_SITES }
      : FALLBACK_BOOTSTRAP
  )
  const [ready, setReady] = useState(hasInlineBootstrap)
  const [error, setError] = useState("")

  useEffect(() => {
    if (hasInlineBootstrap) {
      return
    }
    loadBootstrap()
      .then((payload) => {
        setData({
          ...payload,
          lookupSites: Array.isArray(payload.lookupSites) ? payload.lookupSites : FALLBACK_LOOKUP_SITES,
        })
        setReady(true)
      })
      .catch(() => setError("StablePass could not start. Reload the page and try again."))
  }, [hasInlineBootstrap])

  if (error) {
    return <div className="p-8 text-center text-sm text-destructive">{error}</div>
  }

  return <BootstrapContext.Provider value={{ ...data, ready }}>{children}</BootstrapContext.Provider>
}

export function useBootstrap() {
  const context = useContext(BootstrapContext)
  if (!context) {
    throw new Error("useBootstrap must be used within BootstrapProvider")
  }
  return context
}
