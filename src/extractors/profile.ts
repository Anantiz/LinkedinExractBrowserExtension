import { baseResult, mainRoot, need, titleParts } from "../core/base"
import {
  companyFromLine,
  isDateLine,
  isPresent,
  isSkillsLine,
  looksLikeLocation,
  nestedRoles,
  ownLines,
  topItems
} from "../core/entities"
import { L } from "../core/labels"
import { findSection, isChrome, sectionLines } from "../core/sections"
import { inlineText, linesOf, norm } from "../core/text"
import type { EducationEntry, ExperienceEntry, ProfileResult } from "../types"

/** Top-card lines that are badges, not content. */
function isBadge(line: string): boolean {
  const parts = line.split(/\s*·\s*/).filter(Boolean)
  return parts.length > 0 && parts.every(isBadgePart)
}

function isBadgePart(part: string): boolean {
  const l = part.trim()
  return (
    /^\(.*\)$/.test(l) || // (She/Her)
    /^(1st|2nd|3rd\+?|1er|2e|3e\+?)$/i.test(l) ||
    /^(verified|vérifié|premium)$/i.test(l) ||
    /^[\d,.\s]+\+?\s*(connections|relations|followers|abonnés)\b/i.test(l) ||
    /\b(mutual connections?|relations? en commun)\b/i.test(l)
  )
}

function isContactLine(line: string): boolean {
  const n = norm(line)
  return L.contactInfo.some(c => n.includes(c))
}

function topCard(doc: Document, main: Element) {
  // The name heading: an h1, or (newer layouts) the heading whose text is the name in document.title.
  const fromTitle = titleParts(doc)[0] ?? ""
  const h1 =
    main.querySelector("h1") ??
    doc.querySelector("h1") ??
    (fromTitle
      ? (Array.from(main.querySelectorAll("h2, h3, [role='heading']")).find(h => inlineText(h) === fromTitle) ?? null)
      : null)
  const name = inlineText(h1) || fromTitle || null
  const card = h1 ? (h1.closest("section") ?? h1.parentElement) : null
  const lines = linesOf(card)
  const start = name ? lines.indexOf(name) + 1 : 0
  const rest = lines.slice(start).filter(l => !isBadge(l))

  let location: string | null = null
  const ci = rest.findIndex(isContactLine)
  if (ci >= 0) {
    const line = rest[ci] ?? ""
    const before = line.slice(0, norm(line).search(new RegExp(L.contactInfo.join("|")))).replace(/[\s·•|]+$/, "")
    // rest[0] is the headline, so a location line can only sit between it and "Contact info".
    location = before || (ci > 1 ? (rest[ci - 1] ?? null) : null)
  }
  const headlineLine = rest[0]
  const headline = headlineLine && !isContactLine(headlineLine) && !headlineLine.startsWith(location ?? "\0") ? headlineLine : null
  return { name, headline, location }
}

function currentCompanyFromAria(main: Element): string | null {
  for (const el of Array.from(main.querySelectorAll("[aria-label]"))) {
    const m = (el.getAttribute("aria-label") ?? "").match(/^(?:current company|entreprise actuelle)\s*:\s*(.+?)\.\s*(?:click|cliquez)/i)
    if (m?.[1]) return m[1].trim()
  }
  return null
}

function parseRole(lines: string[], group?: { company: string | null; location: string | null }): ExperienceEntry {
  const [title = null, ...rest] = lines.filter(l => !isChrome(l) && !isLogo(l))
  const di = rest.findIndex(isDateLine)
  let company: string | null = group?.company ?? null
  let i = 0
  if (!group && rest[0] && di !== 0) {
    company = companyFromLine(rest[0])
    i = 1
  }
  const dates = di >= 0 ? (rest[di] ?? null) : null
  const after = rest.slice(di >= 0 ? di + 1 : i).filter(l => !isSkillsLine(l))
  let location: string | null = null
  if (looksLikeLocation(after[0])) location = after.shift() ?? null
  return {
    title,
    company,
    dates,
    location: location ?? group?.location ?? null,
    description: after.join("\n") || null
  }
}

/** "Acme logo", "Logo": image alt / screen-reader text for logos. */
function isLogo(line: string): boolean {
  return /(^|\s)(logo|logotype)$/i.test(line.trim())
}

function experienceFrom(section: Element): ExperienceEntry[] {
  const out: ExperienceEntry[] = []
  for (const item of topItems(section)) {
    const roles = nestedRoles(item)
    if (roles.length > 0) {
      // Several roles at one company: header holds company, total duration, location.
      const head = ownLines(item).filter(l => !isChrome(l) && !isLogo(l))
      const company = companyFromLine(head[0])
      const location = head.slice(1).find(l => looksLikeLocation(l)) ?? null
      for (const r of roles) out.push(parseRole(linesOf(r), { company, location }))
    } else {
      const lines = linesOf(item).filter(l => !isLogo(l))
      if (lines.length) out.push(parseRole(lines))
    }
  }
  return out
}

function educationFrom(section: Element): EducationEntry[] {
  return topItems(section)
    .map(item => linesOf(item).filter(l => !isChrome(l) && !isSkillsLine(l) && !isLogo(l)))
    .filter(lines => lines.length > 0)
    .map(([school = null, ...rest]) => {
      const di = rest.findIndex(isDateLine)
      const degree = di !== 0 && rest[0] ? rest[0] : null
      const after = rest.slice(di >= 0 ? di + 1 : degree ? 1 : 0)
      return { school, degree, dates: di >= 0 ? (rest[di] ?? null) : null, description: after.join("\n") || null }
    })
}

/** Profile page `/in/<slug>/`. Pure; reads only. See SPEC.md §4. */
export function extractProfile(doc: Document, url: string, extractedAt: string): ProfileResult {
  const main = mainRoot(doc)
  const base = baseResult("profile", url, main, extractedAt)
  const w = base.warnings
  const card = topCard(doc, main)

  const about = findSection(main, ["about"], L.about)
  const exp = findSection(main, ["experience"], L.experience)
  const edu = findSection(main, ["education"], L.education)
  const skills = findSection(main, ["skills"], L.skills)

  const experience = exp ? experienceFrom(exp.section) : []
  if (!exp) w.push("experience: section not found")
  const education = edu ? educationFrom(edu.section) : []
  if (!edu) w.push("education: section not found")

  let skillList: string[] | null = null
  if (skills) {
    skillList = topItems(skills.section)
      .map(li => linesOf(li)[0])
      .filter((s): s is string => !!s && !isChrome(s))
  } else {
    w.push("skills: section not visible")
  }

  const current = experience.find(e => isPresent(e.dates)) ?? null
  const currentCompany = currentCompanyFromAria(main) ?? current?.company ?? null

  return {
    ...base,
    name: need(w, "name", card.name),
    headline: need(w, "headline", card.headline),
    location: need(w, "location", card.location),
    current_role: need(w, "current_role", current?.title ?? null),
    current_company: need(w, "current_company", currentCompany),
    about: need(w, "about", about ? sectionLines(about).join("\n") : null),
    experience,
    education,
    skills: skillList,
    profile_url: base.url
  }
}
