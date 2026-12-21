import { api } from "../browser"

/** Safe download filename stem. */
export function safeFilename(name: string, fallback = "linkedin-page"): string {
  return (
    name
      .replace(/[<>:"/\\|?*\p{Cc}]/gu, "_")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100) || fallback
  )
}

/** Save text as a local file. No network: a blob: URL handed to the downloads API. */
export async function saveFile(filename: string, text: string, mime: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }))
  try {
    if (api.downloads?.download) {
      await api.downloads.download({ url, filename, saveAs: false })
    } else {
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      a.click()
    }
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
}

/** Copy text from the popup (an extension page, not the LinkedIn tab). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement("textarea")
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand("copy")
    ta.remove()
    return ok
  }
}
