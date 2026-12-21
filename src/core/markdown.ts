import TurndownService from "turndown"
import { L } from "./labels"
import { inlineText, isLineSpan, isScreenReaderOnly, norm, PUNCT_ONLY } from "./text"

const REMOVE = [
  "nav", "header", "footer", "aside", "script", "style", "noscript", "template",
  "svg", "img", "picture", "video", "audio", "canvas", "iframe", "form",
  "input", "select", "textarea", "dialog", "[hidden]", "[role='dialog']", "[role='alert']"
].join(", ")

const TRACKING = /^(trk|tracking|lipi|refId|eBP|midToken|midSig|lici|trackingId)/i

/**
 * Clean a detached clone of `root` for Markdown. Never touches the live page
 * (rule R4): everything below operates on the clone.
 */
export interface CleanOptions {
  /** Keep the text of non-action buttons (job "Hybrid", "Full-time", salary chips). */
  keepChips?: boolean
}

/** Action buttons, EN + FR. Always removed. */
const ACTION =
  /^(connect|message|more|follow|following|save|saved|apply|easy apply|share|dismiss|close|send|report|show more|show less|see more|see less|…\s*see more|\.\.\.\s*see more|se connecter|suivre|abonné|plus|enregistrer|enregistré|postuler|candidature simplifiée|partager|fermer|envoyer|signaler|voir plus|voir moins|afficher plus|afficher moins|…\s*voir plus)$/i

export function cleanClone(root: Element, baseUrl: string, opts: CleanOptions = {}): Element {
  const clone = root.cloneNode(true) as Element


  for (const el of Array.from(clone.querySelectorAll(REMOVE))) el.remove()
  for (const el of Array.from(clone.querySelectorAll("*"))) {
    if (isScreenReaderOnly(el)) el.remove()
  }
  for (const b of Array.from(clone.querySelectorAll("button"))) {
    const t = (b.textContent ?? "").replace(/\s+/g, " ").trim()
    if (!opts.keepChips || !t || ACTION.test(t)) b.remove()
  }

  // Visible-copy spans are stacked lines on screen: make them blocks.
  const doc = clone.ownerDocument
  for (const span of Array.from(clone.querySelectorAll("span"))) {
    if (!isLineSpan(span) || span.closest("h1, h2, h3, h4, h5, h6")) continue
    if (PUNCT_ONLY.test(span.textContent ?? "")) {
      span.remove()
      continue
    }
    const div = doc.createElement("div")
    while (span.firstChild) div.appendChild(span.firstChild)
    span.replaceWith(div)
  }

  // Recommendation / ad sections, found by heading text.
  for (const h of Array.from(clone.querySelectorAll("h2, h3, [role='heading']"))) {
    if (!h.isConnected && !clone.contains(h)) continue
    const t = norm(inlineText(h))
    if (t && L.junkSections.some(j => t === j || t.startsWith(`${j} `))) {
      ;(h.closest("section") ?? h.parentElement ?? h).remove()
    }
  }

  for (const a of Array.from(clone.querySelectorAll("a"))) {
    const text = inlineText(a)
    if (!text || L.showAll.test(text)) {
      a.remove()
      continue
    }
    const href = a.getAttribute("href")
    if (!href || href.startsWith("#") || href.startsWith("javascript:")) {
      a.removeAttribute("href")
      continue
    }
    try {
      const u = new URL(href, baseUrl)
      for (const k of Array.from(u.searchParams.keys())) if (TRACKING.test(k)) u.searchParams.delete(k)
      a.setAttribute("href", u.toString())
    } catch {
      a.removeAttribute("href")
    }
  }
  return clone
}

const BLOCKISH = "div, p, section, ul, ol, li, h1, h2, h3, h4, h5, h6, table, dl, blockquote"

function turndown(): TurndownService {
  const td = new TurndownService({
    headingStyle: "atx",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
    emDelimiter: "*"
  })
  // LinkedIn wraps whole cards in <a>. A link around blocks becomes its content.
  td.addRule("blockLink", {
    filter: node => node.nodeName === "A" && !!(node as Element).querySelector(BLOCKISH),
    replacement: content => `\n\n${content}\n\n`
  })
  // "- item" with continuation lines indented to the marker width.
  td.addRule("listItem", {
    filter: "li",
    replacement: (content, node, options) => {
      const parent = node.parentNode as Element | null
      let prefix = `${options.bulletListMarker} `
      if (parent?.nodeName === "OL") {
        const start = Number(parent.getAttribute("start") ?? 1)
        prefix = `${start + Array.prototype.indexOf.call(parent.children, node)}. `
      }
      const pad = " ".repeat(prefix.length)
      const body = content.replace(/^\n+/, "").replace(/\n+$/, "\n").replace(/\n/gm, `\n${pad}`)
      return prefix + body + (node.nextSibling && !/\n$/.test(body) ? "\n" : "")
    }
  })
  // Anchors without href: plain text.
  td.addRule("bareAnchor", {
    filter: node => node.nodeName === "A" && !(node as Element).getAttribute("href"),
    replacement: content => content
  })
  return td
}

export function tidy(md: string): string {
  return md
    .split("\n")
    .map(l => l.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export interface MarkdownMeta extends CleanOptions {
  title: string
  url: string
  extractedAt: string
}

/** Clean + convert. `root` is `main`, `body`, or a narrower panel. */
export function toMarkdown(root: Element, meta: MarkdownMeta): string {
  const clean = cleanClone(root, meta.url, meta)
  const body = tidy(turndown().turndown(clean as HTMLElement))
  const source = `> Source: <${meta.url}>  \n> Extracted: ${meta.extractedAt}`
  // Keep the page's own H1 if it starts the body; otherwise add the title.
  const m = body.match(/^# .*(\n|$)/)
  if (m) return `${m[0].trim()}\n\n${source}\n\n${body.slice(m[0].length).trim()}\n`
  return `# ${meta.title}\n\n${source}\n\n${body}\n`
}
