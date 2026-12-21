import { baseResult, mainRoot } from "../core/base"
import type { GenericResult } from "../types"

/** Any page: raw_text of `main` (or `body`). */
export function extractGeneric(doc: Document, url: string, extractedAt: string): GenericResult {
  return baseResult("unknown", url, mainRoot(doc), extractedAt)
}
