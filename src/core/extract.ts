import { extractCompany } from "../extractors/company"
import { extractGeneric } from "../extractors/generic"
import { extractJob, jobPanel } from "../extractors/job"
import { extractProfile } from "../extractors/profile"
import type { ExtractionResult, PageJSON } from "../types"
import { cleanTitle, mainRoot, nowIso } from "./base"
import { detectPage } from "./detect"
import { toMarkdown } from "./markdown"

type Extractor = (doc: Document, url: string, extractedAt: string) => PageJSON

const EXTRACTORS: Partial<Record<PageJSON["page_type"], Extractor>> = {
  profile: extractProfile,
  job: extractJob,
  company: extractCompany
}

/** Narrower Markdown roots for some page types (e.g. job search panel). */
const MD_ROOTS: Partial<Record<PageJSON["page_type"], (doc: Document) => Element | null>> = {
  job: jobPanel
}

function displayTitle(json: PageJSON, doc: Document): string {
  const j = json as { name?: string | null; title?: string | null }
  return j.name || j.title || cleanTitle(doc) || json.url
}

/**
 * Entry point. Never throws: a failing extractor degrades to the generic result
 * plus a warning, and Markdown always comes from `main`/`body`. Read-only (R4).
 */
export function extract(doc: Document, url: string, extractedAt = nowIso()): ExtractionResult {
  const detected = detectPage(url)
  let json: PageJSON
  const fn = EXTRACTORS[detected.type]
  try {
    json = fn ? fn(doc, url, extractedAt) : extractGeneric(doc, url, extractedAt)
  } catch (e) {
    json = extractGeneric(doc, url, extractedAt)
    json.warnings.push(`${detected.type} extractor failed: ${(e as Error)?.message ?? e}`)
  }

  let root = mainRoot(doc)
  try {
    root = MD_ROOTS[detected.type]?.(doc) ?? root
  } catch {
    // keep main
  }

  const title = displayTitle(json, doc)
  let markdown: string
  try {
    markdown = toMarkdown(root, { title, url: json.url, extractedAt, keepChips: detected.type === "job" })
  } catch (e) {
    // Last resort: plain text is valid Markdown.
    markdown = `# ${title}\n\n> Source: <${json.url}>\n\n${json.raw_text}\n`
    json.warnings.push(`markdown conversion failed: ${(e as Error)?.message ?? e}`)
  }
  return { title, markdown, json }
}
