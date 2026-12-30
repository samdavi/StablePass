const NOTICE_KEY = "stablepass-performance-notice"
const NOTICE_VALUE = "dismissed"
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365

function cookieDismissed() {
  return document.cookie.split("; ").some((part) => part === `${NOTICE_KEY}=${NOTICE_VALUE}`)
}

export function performanceNoticeDismissed() {
  try {
    if (cookieDismissed()) return true
    return localStorage.getItem(NOTICE_KEY) === NOTICE_VALUE
  } catch {
    return cookieDismissed()
  }
}

export function dismissPerformanceNotice() {
  document.cookie = `${NOTICE_KEY}=${NOTICE_VALUE}; Max-Age=${COOKIE_MAX_AGE}; Path=/; SameSite=Lax`
  try {
    localStorage.setItem(NOTICE_KEY, NOTICE_VALUE)
  } catch {
    // Cookie is enough when storage is blocked.
  }
}
