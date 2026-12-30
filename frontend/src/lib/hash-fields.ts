export type HashField = {
  id: string
  label: string
  jsonKey: string
  common: boolean
}

export const HASH_FIELDS: HashField[] = [
  { id: "md5", label: "MD5", jsonKey: "MD5Hash", common: true },
  { id: "sha1", label: "SHA-1", jsonKey: "SHA1Hash", common: true },
  { id: "sha256", label: "SHA-256", jsonKey: "SHA256Hash", common: true },
  { id: "sha512", label: "SHA-512", jsonKey: "SHA512Hash", common: true },
  { id: "ntlm", label: "NTLM", jsonKey: "NTLMHash", common: true },
  { id: "md4", label: "MD4", jsonKey: "MD4Hash", common: false },
  { id: "sha224", label: "SHA-224", jsonKey: "SHA224Hash", common: false },
  { id: "sha384", label: "SHA-384", jsonKey: "SHA384Hash", common: false },
  { id: "sha3_224", label: "SHA3-224", jsonKey: "SHA3_224Hash", common: false },
  { id: "sha3_256", label: "SHA3-256", jsonKey: "SHA3_256Hash", common: false },
  { id: "sha3_384", label: "SHA3-384", jsonKey: "SHA3_384Hash", common: false },
  { id: "sha3_512", label: "SHA3-512", jsonKey: "SHA3_512Hash", common: false },
  { id: "blake2s", label: "BLAKE2s", jsonKey: "BLAKE2SHash", common: false },
  { id: "blake2b", label: "BLAKE2b", jsonKey: "BLAKE2BHash", common: false },
]

export const COMMON_HASH_IDS = HASH_FIELDS.filter((item) => item.common).map((item) => item.id)

export function hashFieldsFromTypes(hashTypes?: { id: string; label: string; common?: boolean }[]) {
  if (!hashTypes?.length) {
    return HASH_FIELDS
  }
  return hashTypes.map((item) => ({
    id: item.id,
    label: item.label,
    jsonKey: `${item.id.toUpperCase()}Hash`,
    common: Boolean(item.common),
  }))
}
