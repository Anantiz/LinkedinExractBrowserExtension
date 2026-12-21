// Layout-free text extraction that behaves the same in jsdom and browsers.
// See DECISIONS.md #6.

const BLOCK = new Set([
  "ADDRESS", "ARTICLE", "ASIDE", "BLOCKQUOTE", "BR", "DD", "DIV", "DL", "DT",
  "FIELDSET", "FIGCAPTION", "FIGURE", "FOOTER", "FORM", "H1", "H2", "H3", "H4",
  "H5", "H6", "HEADER", "HR", "LI", "MAIN", "NAV", "OL", "P", "PRE", "SECTION",
  "TABLE", "TR", "TD", "TH", "UL"
])

const SKIP = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SVG", "BUTTON", "SELECT", "OPTION", "TEXTAREA", "INPUT"])

/** Screen-reader-only duplicates of visible text. Conventional, not generated, class names. */
export function isScreenReaderOnly(el: Element): boolean {
  return el.classList.contains("visually-hidden") || el.classList.contains("sr-only")
}

/**
 * LinkedIn renders each visible text fragment as <span aria-hidden="true"> next
 * to a screen-reader copy; CSS stacks them as lines. Treat them as lines.
 */
export function isLineSpan(el: Element): boolean {
  return el.tagName.toUpperCase() === "SPAN" && el.getAttribute("aria-hidden") === "true"
}

/** Lines that are only separators: "·", "•", "|", "-". */
export const PUNCT_ONLY = /^[\s·•|\-–—,]*$/

export interface TextOptions {
  /** Keep the text of <button> elements (job "Hybrid"/"Full-time" chips live in buttons). */
  keepButtons?: boolean
  /** Stop collecting text when this node is reached (document order). */
  stopAt?: Node | null
}

interface WalkState {
  stopped: boolean
}

function skipped(el: Element, opts: TextOptions): boolean {
  const tag = el.tagName.toUpperCase()
  if (tag === "BUTTON" && opts.keepButtons) return false
  return SKIP.has(tag) || isScreenReaderOnly(el) || el.hasAttribute("hidden")
}

function walk(node: Node, out: string[], opts: TextOptions, st: WalkState = { stopped: false }): void {
  if (st.stopped) return
  if (opts.stopAt && node === opts.stopAt) {
    st.stopped = true
    return
  }
  if (node.nodeType === 3) {
    out.push((node.nodeValue ?? "").replace(/\s+/g, " "))
    return
  }
  if (node.nodeType !== 1) return
  const el = node as Element
  if (skipped(el, opts)) return
  const block = BLOCK.has(el.tagName.toUpperCase()) || isLineSpan(el)
  if (block) out.push("\n")
  for (const child of Array.from(el.childNodes)) walk(child, out, opts, st)
  if (block) out.push("\n")
}

/** Collapse runs of identical lines (LinkedIn's visible + hidden copies). */
function dedupe(lines: string[]): string[] {
  const out: string[] = []
  for (const l of lines) if (out[out.length - 1] !== l) out.push(l)
  return out
}

/** Non-empty, trimmed text lines of an element, with block-level breaks. */
export function linesOf(el: Element | null | undefined, opts: TextOptions = {}): string[] {
  if (!el) return []
  const parts: string[] = []
  walk(el, parts, opts)
  return dedupe(
    parts
      .join("")
      .split("\n")
      .map(l => l.replace(/\s+/g, " ").trim())
      .filter(l => l && !PUNCT_ONLY.test(l))
  )
}

/** Text of an element, one line per block. */
export function textOf(el: Element | null | undefined, opts: TextOptions = {}): string {
  return linesOf(el, opts).join("\n")
}

/** Single-line text (for headings, links). */
export function inlineText(el: Element | null | undefined): string {
  return linesOf(el).join(" ").trim()
}

/** Lowercase, accent-free, apostrophe-normalized; for label matching. */
export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}
