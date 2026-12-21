// Shared between the background (context menu) and the popup.

export const MENU = {
  parent: "lix",
  copyJson: "lix-copy-json",
  copyMd: "lix-copy-md",
  open: "lix-open"
} as const

/** Message from the Chrome background to its offscreen document. */
export const COPY_MSG = "lix-offscreen-copy"

export function isLinkedIn(url: string | undefined): boolean {
  if (!url) return false
  try {
    const u = new URL(url)
    return u.protocol === "https:" && /(^|\.)linkedin\.com$/i.test(u.hostname)
  } catch {
    return false
  }
}
