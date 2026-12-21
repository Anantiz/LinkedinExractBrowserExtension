import { describe, expect, it } from "vitest"
import { extract } from "../src/core/extract"
import { domFromHtml, FIXED_TIME, loadFixture } from "./helpers"

const PROFILE_URL = "https://www.linkedin.com/in/jane-exampleton/?trk=foo"

describe("Markdown extraction", () => {
  it("converts main content, strips chrome and recommendation sections", () => {
    const doc = loadFixture("profile-long-en.html", PROFILE_URL)
    const { markdown } = extract(doc, PROFILE_URL, FIXED_TIME)
    expect(markdown).toMatch(/^# Jane Exampleton/)
    expect(markdown).toContain("Source: <https://www.linkedin.com/in/jane-exampleton/>")
    expect(markdown).toContain("## Experience")
    expect(markdown).toContain("Staff Robotics Engineer")
    expect(markdown).toContain("I build robots that move safely around people.")
    // removed
    expect(markdown).not.toContain("My Network") // nav
    expect(markdown).not.toContain("People also viewed")
    expect(markdown).not.toContain("Someone Else")
    expect(markdown).not.toContain("People you may know") // aside
    expect(markdown).not.toContain("User Agreement") // footer
    expect(markdown).not.toContain("Show all")
    expect(markdown).not.toContain("see more")
    expect(markdown).not.toContain("Connect") // button
    expect(markdown).not.toContain("logo") // screen-reader text
    // screen-reader duplicates removed: text appears once
    expect(markdown.match(/Globex Labs · Full-time/g)?.length).toBe(1)
    expect(markdown).not.toMatch(/\n{3,}/)
  })

  it("makes links absolute and drops tracking params", () => {
    const html = `<main><p><a href="/company/acme/?trk=abc&x=1">Acme</a></p></main>`
    const { markdown } = extract(domFromHtml(html, "https://www.linkedin.com/feed/"), "https://www.linkedin.com/feed/", FIXED_TIME)
    expect(markdown).toContain("[Acme](https://www.linkedin.com/company/acme/?x=1)")
  })

  it("falls back to body when there is no main", () => {
    const html = `<html><head><title>Something | LinkedIn</title></head><body><div><p>Hello body</p></div></body></html>`
    const r = extract(domFromHtml(html, "https://www.linkedin.com/feed/"), "https://www.linkedin.com/feed/", FIXED_TIME)
    expect(r.markdown).toContain("Hello body")
    expect(r.title).toBe("Something")
    expect(r.json.page_type).toBe("unknown")
    expect(r.json.raw_text).toBe("Hello body")
  })

  it("never modifies the page DOM (rule R4)", () => {
    const doc = loadFixture("profile-long-en.html", PROFILE_URL)
    const before = doc.documentElement.outerHTML
    extract(doc, PROFILE_URL, FIXED_TIME)
    expect(doc.documentElement.outerHTML).toBe(before)
  })

  it("produces Markdown and raw_text even on an empty page", () => {
    const doc = domFromHtml("<html><body></body></html>", "https://www.linkedin.com/in/x/")
    const r = extract(doc, "https://www.linkedin.com/in/x/", FIXED_TIME)
    expect(r.markdown).toContain("# ")
    expect(typeof r.json.raw_text).toBe("string")
  })
})
