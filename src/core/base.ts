import type { BaseResult, PageType } from "../types"
import { detectPage } from "./detect"
import { textOf } from "./text"

/** `main`, falling back to `body`. */
export function mainRoot(doc: Document): Element {
  return doc.querySelector("main") ?? doc.body ?? doc.documentElement
}

/** document.title without the "(3) " notification count and the " | LinkedIn" suffix. */
export function cleanTitle(doc: Document): string {
  return (doc.title || "")
    .replace(/^\(\d+\+?\)\s*/, "")
    .replace(/\s*\|\s*LinkedIn\s*$/i, "")
    .trim()
}

/** Split a cleaned title on " | " separators. */
export function titleParts(doc: Document): string[] {
  return cleanTitle(doc)
    .split(/\s+\|\s+/)
    .map(s => s.trim())
    .filter(Boolean)
}

export function baseResult<T extends PageType>(
  type: T,
  url: string,
  root: Element,
  extractedAt: string
): BaseResult & { page_type: T } {
  return {
    page_type: type,
    url: detectPage(url).canonicalUrl,
    source_url: url,
    extracted_at: extractedAt,
    raw_text: textOf(root),
    warnings: []
  }
}

/** Records a warning when a value is null; returns the value unchanged. */
export function need<V>(warnings: string[], field: string, value: V | null | undefined): V | null {
  if (value === null || value === undefined || value === "") {
    warnings.push(`${field}: not found`)
    return null
  }
  return value
}

export function nowIso(): string {
  return new Date().toISOString()
}
