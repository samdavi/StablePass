import { useLayoutEffect } from "react"
import { useLocation } from "react-router-dom"

function scrollToHash(hash: string) {
  const id = decodeURIComponent(hash.replace(/^#/, ""))
  if (!id) {
    return false
  }
  const target = document.getElementById(id) ?? document.getElementsByName(id)[0]
  if (!target) {
    return false
  }
  target.scrollIntoView()
  return true
}

export function ScrollToTop() {
  const { pathname, search, hash } = useLocation()

  useLayoutEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual"
    }
  }, [])

  useLayoutEffect(() => {
    if (hash && scrollToHash(hash)) {
      return
    }

    window.scrollTo(0, 0)

    if (!hash) {
      return
    }

    let attempts = 0
    const timer = window.setInterval(() => {
      attempts += 1
      if (scrollToHash(hash) || attempts >= 20) {
        window.clearInterval(timer)
      }
    }, 50)

    return () => window.clearInterval(timer)
  }, [pathname, search, hash])

  return null
}
