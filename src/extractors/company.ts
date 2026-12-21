import { baseResult, mainRoot, need, titleParts } from "../core/base"
import { L } from "../core/labels"
import { findSection, isChrome } from "../core/sections"
import { inlineText, linesOf, norm } from "../core/text"
import type { CompanyResult } from "../types"

const FIELDS = {
  website: ["website", "site web", "site internet"],
  industry: ["industry", "secteur", "secteur d'activite"],
  size: ["company size", "taille de l'entreprise", "taille"],
  headquarters: ["headquarters", "siege social", "siege"]
} as const

type Field = keyof typeof FIELDS

const FOLLOWERS = /\b(followers?|abonnés?|abonnes?)\b/i
const EMPLOYEES = /\b(employees?|employés?|salariés?|employes?|salaries?)\b/i
const VISIT = /^(visit website|voir le site web|visiter le site web|website|site web)$/i

function fieldOf(label: string): Field | null {
  const n = norm(label).replace(/\s*:$/, "")
  for (const [k, v] of Object.entries(FIELDS)) if ((v as readonly string[]).includes(n)) return k as Field
  return null
}

/** Unwrap LinkedIn's /redir/redirect?url=... links (string parsing only, no request). */
function unwrapHref(href: string, base: string): string {
  try {
    const u = new URL(href, base)
    if (/linkedin\.com$/i.test(u.hostname) && u.pathname.startsWith("/redir/")) return u.searchParams.get("url") ?? u.toString()
    return u.toString()
  } catch {
    return href
  }
}

/** Website, industry, size, HQ from <dl> pairs (About tab), else "Label / value" lines. */
function details(root: Element, url: string): Partial<Record<Field, string>> {
  const out: Partial<Record<Field, string>> = {}
  for (const dt of Array.from(root.querySelectorAll("dt"))) {
    const f = fieldOf(inlineText(dt))
    if (!f || out[f]) continue
    let dd = dt.nextElementSibling
    while (dd && dd.tagName !== "DD") dd = dd.nextElementSibling
    if (!dd) continue
    const a = dd.querySelector("a[href]")
    out[f] = f === "website" && a ? unwrapHref(a.getAttribute("href") ?? "", url) : inlineText(dd)
  }
  if (Object.keys(out).length === 0) {
    const lines = linesOf(root)
    lines.forEach((l, i) => {
      const f = fieldOf(l)
      const next = lines[i + 1]
      if (f && next && !out[f] && !fieldOf(next)) out[f] = next
    })
  }
  return out
}

/** Company page `/company/<slug>/` (any tab; most fields on /about/). Pure; reads only. */
export function extractCompany(doc: Document, url: string, extractedAt: string): CompanyResult {
  const main = mainRoot(doc)
  const base = baseResult("company", url, main, extractedAt)
  const w = base.warnings

  const h1 = main.querySelector("h1") ?? doc.querySelector("h1")
  const fromTitle = (titleParts(doc)[0] ?? "").replace(/:\s*[^:]+$/, "").trim()
  const name = inlineText(h1) || fromTitle || null

  const card = h1 ? (h1.closest("section") ?? h1.parentElement) : null
  const cardLines = linesOf(card)
  const after = cardLines.slice(name ? cardLines.indexOf(name) + 1 : 0).filter(l => !isChrome(l))
  const isInfo = (l: string) => FOLLOWERS.test(l) || EMPLOYEES.test(l)
  const tagline = after.find(l => !isInfo(l) && !VISIT.test(l)) ?? null
  const sizeFromCard =
    after
      .flatMap(l => l.split(/\s+·\s+/))
      .map(s => s.trim())
      .find(s => EMPLOYEES.test(s)) ?? null

  const d = details(main, url)

  let website = d.website ?? null
  if (!website && card) {
    const a = Array.from(card.querySelectorAll("a[href]")).find(x => VISIT.test(inlineText(x)))
    if (a) website = unwrapHref(a.getAttribute("href") ?? "", url)
  }

  let about: string | null = null
  const overview = findSection(main, [], L.companyOverview)
  if (overview) {
    const stop = overview.section.querySelector("dl")
    const head = overview.heading ? norm(inlineText(overview.heading)) : ""
    const lines = linesOf(overview.section, { stopAt: stop }).filter(l => !isChrome(l) && norm(l) !== head)
    about = lines.join("\n") || null
  }

  const where = " (open the company's About tab for more)"
  return {
    ...base,
    name: need(w, "name", name),
    tagline: need(w, "tagline", tagline),
    industry: need(w, `industry${d.industry ? "" : where}`, d.industry),
    size: need(w, "size", d.size ?? sizeFromCard),
    headquarters: need(w, `headquarters${d.headquarters ? "" : where}`, d.headquarters),
    website: need(w, "website", website),
    about: need(w, "about", about)
  }
}
