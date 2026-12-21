// Shared between the background (context menu) and the popup (auto-extract).

export const MENU_ID = "lix-extract"

/** Set by the context menu just before it opens the popup; the popup consumes it. */
export const AUTO_KEY = "autoExtractAt"

/** A pending auto-extract older than this is ignored. */
export const AUTO_TTL_MS = 10_000

export function isLinkedIn(url: string | undefined): boolean {
  if (!url) return false
  try {
    const u = new URL(url)
    return u.protocol === "https:" && /(^|\.)linkedin\.com$/i.test(u.hostname)
  } catch {
    return false
  }
}
