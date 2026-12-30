import { useEffect, useRef } from "react"

import { cancelLookup, createLookupId } from "@/lib/api"

export function useLookupSession() {
  const abortRef = useRef<AbortController | null>(null)
  const lookupIdRef = useRef<string | null>(null)

  function stopLookup() {
    abortRef.current?.abort()
    abortRef.current = null
    if (lookupIdRef.current) {
      cancelLookup(lookupIdRef.current)
      lookupIdRef.current = null
    }
  }

  function startLookup() {
    stopLookup()
    const controller = new AbortController()
    const lookupId = createLookupId()
    abortRef.current = controller
    lookupIdRef.current = lookupId
    return { controller, lookupId }
  }

  function clearLookup() {
    abortRef.current = null
    lookupIdRef.current = null
  }

  useEffect(() => {
    const onLeave = () => stopLookup()
    window.addEventListener("pagehide", onLeave)
    window.addEventListener("beforeunload", onLeave)
    return () => {
      window.removeEventListener("pagehide", onLeave)
      window.removeEventListener("beforeunload", onLeave)
      stopLookup()
    }
  }, [])

  return { startLookup, stopLookup, clearLookup }
}
