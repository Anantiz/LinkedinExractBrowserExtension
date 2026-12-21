import type { PageType } from "../types"

export interface Detected {
  type: PageType
  canonicalUrl: string
  /** profile slug, job id or company slug */
  id: string | null
}

const BASE = "https://www.linkedin.com"

/** Page type and canonical URL, from the URL alone. Pure. See SPEC.md §5. */
export function detectPage(href: string): Detected {
  let u: URL
  try {
    u = new URL(href)
  } catch {
    return { type: "unknown", canonicalUrl: href, id: null }
  }
  const plain = `${u.origin}${u.pathname}`
  if (!/(^|\.)linkedin\.com$/i.test(u.hostname)) {
    return { type: "unknown", canonicalUrl: plain, id: null }
  }
  const path = u.pathname

  let m = path.match(/^\/in\/([^/]+)\/?$/)
  if (m?.[1]) {
    const slug = decodeURIComponent(m[1])
    return { type: "profile", canonicalUrl: `${BASE}/in/${encodeURIComponent(slug)}/`, id: slug }
  }

  m = path.match(/^\/jobs\/view\/(?:[^/]*?-)?(\d+)\/?/)
  if (m?.[1]) {
    return { type: "job", canonicalUrl: `${BASE}/jobs/view/${m[1]}/`, id: m[1] }
  }

  if (/^\/jobs\/(search|collections)(\/|$)/.test(path)) {
    const id = u.searchParams.get("currentJobId")
    if (id && /^\d+$/.test(id)) {
      return { type: "job", canonicalUrl: `${BASE}/jobs/view/${id}/`, id }
    }
    return { type: "unknown", canonicalUrl: plain, id: null }
  }

  m = path.match(/^\/company\/([^/]+)(\/[^/]*)?\/?$/)
  if (m?.[1]) {
    const slug = decodeURIComponent(m[1])
    return { type: "company", canonicalUrl: `${BASE}/company/${encodeURIComponent(slug)}/`, id: slug }
  }

  return { type: "unknown", canonicalUrl: plain, id: null }
}
