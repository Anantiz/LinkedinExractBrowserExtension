// Helpers for LinkedIn "entity" lists (experience, education, skills): list
// items found by structure, lines classified by content, never by class name.
import { linesOf } from "./text"

const MONTHS =
  "jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december|" +
  "janv|févr|fevr|mars|avr|mai|juin|juil|août|aout|déc|janvier|février|avril|juillet|septembre|octobre|novembre|décembre"
const YEAR = /\b(19|20)\d{2}\b/
const PRESENT = /\b(present|today|now)\b|aujourd|actuel|ce jour/i
const DURATION = /\b\d+\s*(yrs?|mos?|years?|months?|ans?|mois)\b/i
const RANGE = /\s[-–—]\s|\s(to|à|au)\s/i

/** "Jan 2020 - Present · 4 yrs", "2013 - 2015", "janv. 2020 - aujourd’hui". */
export function isDateLine(line: string): boolean {
  const l = line.trim()
  if (l.length > 80) return false
  if (/^(19|20)\d{2}$/.test(l)) return true
  if (!YEAR.test(l)) return false
  return RANGE.test(l) || PRESENT.test(l) || DURATION.test(l) || new RegExp(`^(${MONTHS})\\.?\\s+(19|20)\\d{2}$`, "i").test(l)
}

export function isPresent(dates: string | null): boolean {
  return !!dates && PRESENT.test(dates)
}

const WORKPLACE = /\b(remote|hybrid|on-site|onsite|sur site|hybride|à distance|a distance|télétravail|teletravail|présentiel)\b/i

export function looksLikeLocation(line: string | undefined): boolean {
  if (!line) return false
  const l = line.trim()
  if (l.length > 80 || /[.!?:]$/.test(l) || isSkillsLine(l) || isDateLine(l)) return false
  if (l.includes(",") || WORKPLACE.test(l)) return true
  const words = l.split(/\s+/)
  return words.length <= 3 && words.every(w => /^\p{Lu}/u.test(w))
}

export function isSkillsLine(line: string): boolean {
  return /^(skills|compétences|competences)\s*:/i.test(line.trim())
}

const EMPLOYMENT =
  /^(full-time|part-time|contract|temporary|internship|apprenticeship|freelance|self-employed|seasonal|volunteer|temps plein|temps partiel|cdi|cdd|contrat|stage|alternance|apprentissage|indépendant|independant|freelance|intérim|interim|saisonnier|bénévolat|benevolat)$/i

export function isEmploymentType(s: string): boolean {
  return EMPLOYMENT.test(s.trim())
}

/** "Acme · Full-time" → "Acme"; "Full-time" → null. */
export function companyFromLine(line: string | undefined): string | null {
  if (!line) return null
  const first = line.split(/\s+·\s+/)[0]?.trim() ?? ""
  return first && !isEmploymentType(first) ? first : null
}

/** List items of a section that are not nested in another item. */
export function topItems(section: Element): Element[] {
  return Array.from(section.querySelectorAll("li")).filter(li => {
    const parent = li.parentElement?.closest("li")
    return !parent || !section.contains(parent)
  })
}

/** Lines of an item, ignoring text inside its nested list items. */
export function ownLines(item: Element): string[] {
  const clone = item.cloneNode(true) as Element
  for (const li of Array.from(clone.querySelectorAll("li"))) li.remove()
  return linesOf(clone)
}

/** Nested list items that look like roles (have their own date line). */
export function nestedRoles(item: Element): Element[] {
  return Array.from(item.querySelectorAll("li")).filter(li => {
    const own = ownLines(li)
    return own.length >= 2 && (own[0]?.length ?? 0) < 150 && own.some(isDateLine)
  })
}
