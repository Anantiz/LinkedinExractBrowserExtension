import { baseResult, mainRoot, need, titleParts } from "../core/base"
import { detectPage } from "../core/detect"
import { L } from "../core/labels"
import { findSection, isChrome } from "../core/sections"
import { inlineText, linesOf, norm } from "../core/text"
import type { JobResult } from "../types"

const WORKPLACE = /^(on-site|onsite|hybrid|remote|sur site|hybride|à distance|a distance|télétravail( complet| partiel)?|teletravail)$/i
const EMPLOYMENT =
  /^(full-time|part-time|contract|temporary|internship|volunteer|apprenticeship|temps plein|temps partiel|contrat|cdi|cdd|stage|intérim|interim|bénévolat|benevolat|alternance|freelance|apprentissage|temporaire)$/i
const POSTED = /\b(ago)\b|^il y a\b|^(reposted|republié|republiée|posted|publié|publiée)\b/i
const APPLICANTS = /applicant|candidat|clicked apply|cliqué sur postuler|ont postulé|people clicked/i

/** The job description element: #job-details, or the "About the job" section. */
function descriptionEl(scope: ParentNode): Element | null {
  return scope.querySelector("[id='job-details']") ?? findSection(scope, [], L.jobAbout)?.section ?? null
}

/** The job title heading inside `scope`: an h1, or a heading linking to /jobs/view/, outside result lists. */
function titleHeading(scope: Element): Element | null {
  const h1 = Array.from(scope.querySelectorAll("h1")).find(h => !h.closest("li"))
  if (h1) return h1
  return (
    Array.from(scope.querySelectorAll("h2, h3")).find(
      h => !h.closest("li") && !!h.querySelector("a[href*='/jobs/view/']")
    ) ?? null
  )
}

/**
 * The job details container: the nearest ancestor of the description that also
 * holds the title. On /jobs/search/ this is the right-hand panel, excluding the
 * results list. See DECISIONS.md #8.
 */
export function jobPanel(doc: Document): Element | null {
  const desc = descriptionEl(doc)
  if (!desc) return null
  for (let el = desc.parentElement; el; el = el.parentElement) {
    if (titleHeading(el)) return el
    if (el === doc.body) break
  }
  return null
}

function segments(lines: string[]): string[] {
  return lines.flatMap(l => l.split(/\s+·\s+/)).map(s => s.trim()).filter(Boolean)
}

function companyIn(scope: Element, stop: Element | null): string | null {
  for (const a of Array.from(scope.querySelectorAll("a[href*='/company/']"))) {
    if (a.closest("li") || (stop && (stop === a || stop.contains(a)))) continue
    if (stop && stop.compareDocumentPosition(a) & 4 /* FOLLOWING */) continue
    const t = inlineText(a)
    if (t && !/logo$/i.test(t)) return t
  }
  return null
}

/** Job post: /jobs/view/<id>/ or the side panel of /jobs/search/. Pure; reads only. */
export function extractJob(doc: Document, url: string, extractedAt: string): JobResult {
  const detected = detectPage(url)
  const standalone = /\/jobs\/view\//.test(new URL(url).pathname)
  const panel = jobPanel(doc)
  const root = panel ?? mainRoot(doc)
  const base = baseResult("job", url, root, extractedAt)
  const w = base.warnings
  if (!panel) w.push("job panel: not found, using main")

  const desc = descriptionEl(root)
  const heading = titleHeading(root)
  const fromTitle = standalone ? titleParts(doc) : []
  const title = inlineText(heading) || fromTitle[0] || null
  const company = companyIn(root, desc) ?? fromTitle[1] ?? null

  // Top card: everything before the description, buttons included (chips).
  const top = linesOf(root, { keepButtons: true, stopAt: desc })
  const ti = title ? top.indexOf(title) : -1
  const segs = segments(top.slice(ti + 1)).filter(s => !isChrome(s))

  const workplace = segs.find(s => WORKPLACE.test(s)) ?? null
  const employment = segs.find(s => EMPLOYMENT.test(s)) ?? null
  const posted = segs.find(s => POSTED.test(s)) ?? null
  const applicants = segs.find(s => APPLICANTS.test(s)) ?? null

  // Location: on the line carrying "posted"/"applicants", the segment that is none of the others.
  let location: string | null = null
  const metaLine = top.slice(ti + 1).find(l => segments([l]).some(s => POSTED.test(s) || APPLICANTS.test(s)))
  if (metaLine) {
    location =
      segments([metaLine]).find(
        s => s !== company && !POSTED.test(s) && !APPLICANTS.test(s) && !WORKPLACE.test(s) && !EMPLOYMENT.test(s)
      ) ?? null
    if (location) location = location.replace(/\s*\((on-site|hybrid|remote|sur site|hybride|à distance)\)\s*$/i, "")
  }

  let description: string | null = null
  if (desc) {
    const lines = linesOf(desc).filter(l => !isChrome(l))
    if (lines[0] && L.jobAbout.includes(norm(lines[0]))) lines.shift()
    description = lines.join("\n") || null
  }

  return {
    ...base,
    job_id: detected.id,
    title: need(w, "title", title),
    company: need(w, "company", company),
    location: need(w, "location", location),
    workplace_type: need(w, "workplace_type", workplace),
    employment_type: need(w, "employment_type", employment),
    posted: need(w, "posted", posted),
    applicants: need(w, "applicants", applicants),
    description: need(w, "description", description)
  }
}
