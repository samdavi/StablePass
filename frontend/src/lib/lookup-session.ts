import { useEffect, useRef } from "react"

import { cancelLookup, createLookupId } from "@/lib/api"

export function useLookupSession() {
  const abortRef = useRef<AbortController | null>(null)
  const lookupIdRef = useRef<string | null>(null)
  const pendingCancelRef = useRef<Promise<void> | null>(null)

  function stopLookup(options?: { beacon?: boolean }) {
    abortRef.current?.abort()
    abortRef.current = null
    if (lookupIdRef.current) {
      const id = lookupIdRef.current
      lookupIdRef.current = null
      const cancelPromise = cancelLookup(id, options)
      pendingCancelRef.current = cancelPromise
      void cancelPromise.finally(() => {
        if (pendingCancelRef.current === cancelPromise) {
          pendingCancelRef.current = null
        }
      })
    }
  }

  async function startLookup() {
    stopLookup()
    if (pendingCancelRef.current) {
      await pendingCancelRef.current
    }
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
    const onLeave = () => stopLookup({ beacon: true })
    window.addEventListener("pagehide", onLeave)
    window.addEventListener("beforeunload", onLeave)
    return () => {
      window.removeEventListener("pagehide", onLeave)
      window.removeEventListener("beforeunload", onLeave)
      stopLookup({ beacon: true })
    }
  }, [])

  return { startLookup, stopLookup, clearLookup }
}
