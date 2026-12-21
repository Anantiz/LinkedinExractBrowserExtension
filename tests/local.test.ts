// Runs the extractors on REAL saved pages in fixtures/local/ (gitignored, never
// committed: rule R6). Writes outputs to fixtures/local/out/ for inspection.
//
// Save a page with Ctrl+S ("Web Page, complete" or "HTML only") into
// fixtures/local/. The page URL is taken from, in order:
//   1. a sidecar file <name>.url containing the URL,
//   2. Chrome's "<!-- saved from url=(...)https://... -->" comment,
//   3. <link rel="canonical"> or <meta property="og:url">,
//   4. the file name prefix: profile-*, job-*, company-* (a placeholder URL).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { JSDOM } from "jsdom"
import { describe, expect, it } from "vitest"
import { extract } from "../src/core/extract"

const DIR = "fixtures/local"
const OUT = join(DIR, "out")
const files = existsSync(DIR) ? readdirSync(DIR).filter(f => /\.html?$/i.test(f)) : []

function urlFor(file: string, html: string): string {
  const side = join(DIR, file.replace(/\.html?$/i, ".url"))
  if (existsSync(side)) return readFileSync(side, "utf8").trim()
  const saved = html.match(/<!--\s*saved from url=\(\d+\)(\S+?)\s*-->/i)?.[1]
  if (saved) return saved
  const doc = new JSDOM(html).window.document
  const canon =
    doc.querySelector("link[rel=canonical]")?.getAttribute("href") ??
    doc.querySelector("meta[property='og:url']")?.getAttribute("content")
  if (canon?.includes("linkedin.com")) return canon
  if (file.startsWith("profile")) return "https://www.linkedin.com/in/local-fixture/"
  if (file.startsWith("job")) return "https://www.linkedin.com/jobs/view/1/"
  if (file.startsWith("company")) return "https://www.linkedin.com/company/local-fixture/about/"
  return "https://www.linkedin.com/unknown/"
}

describe.skipIf(files.length === 0)("local saved pages (fixtures/local)", () => {
  mkdirSync(OUT, { recursive: true })
  it.each(files)("%s", file => {
    const html = readFileSync(join(DIR, file), "utf8")
    const url = urlFor(file, html)
    const doc = new JSDOM(html, { url }).window.document
    const r = extract(doc, url)
    const stem = file.replace(/\.html?$/i, "")
    writeFileSync(join(OUT, `${stem}.md`), r.markdown)
    writeFileSync(join(OUT, `${stem}.json`), `${JSON.stringify(r.json, null, 2)}\n`)
    console.log(`${file}: ${r.json.page_type}, ${r.json.warnings.length} warning(s)${r.json.warnings.map(w => `\n  - ${w}`).join("")}`)
    expect(r.markdown.length).toBeGreaterThan(20)
    expect(r.json.raw_text.length).toBeGreaterThan(0)
  })
})
