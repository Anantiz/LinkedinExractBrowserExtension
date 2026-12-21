import { L } from "./labels"
import { inlineText, linesOf, norm } from "./text"

export interface Found {
  section: Element
  heading: Element | null
}

const HEADINGS = "h1, h2, h3, h4, [role='heading']"

function container(el: Element): Element {
  return el.closest("section") ?? el.parentElement ?? el
}

/**
 * Find a content section: first by id anchor (e.g. #experience), then by
 * heading text (EN/FR, exact match first, then prefix). See SPEC.md §6.
 */
export function findSection(
  root: ParentNode,
  ids: readonly string[],
  labels: readonly string[]
): Found | null {
  for (const id of ids) {
    const el = root.querySelector(`[id="${id}"]`)
    if (el) {
      const section = container(el)
      return { section, heading: section.querySelector(HEADINGS) }
    }
  }
  const heads = Array.from(root.querySelectorAll(HEADINGS))
  const texts = heads.map(h => norm(inlineText(h)))
  for (const exact of [true, false]) {
    for (let i = 0; i < heads.length; i++) {
      const t = texts[i] ?? ""
      const hit = labels.some(l => (exact ? t === l : t.startsWith(`${l} `)))
      if (hit) {
        const h = heads[i] as Element
        return { section: container(h), heading: h }
      }
    }
  }
  return null
}

/** Is this line UI chrome rather than content? */
export function isChrome(line: string): boolean {
  return L.showAll.test(line.trim())
}

/** Section lines without the heading and "Show all…" chrome. */
export function sectionLines(found: Found): string[] {
  const head = found.heading ? norm(inlineText(found.heading)) : null
  return linesOf(found.section).filter((l, i) => !(i === 0 && head && norm(l) === head) && !isChrome(l))
}
