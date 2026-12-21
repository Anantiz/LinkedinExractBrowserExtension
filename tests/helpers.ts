import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { JSDOM } from "jsdom"

const here = dirname(fileURLToPath(import.meta.url))

export function loadFixture(name: string, url: string): Document {
  const html = readFileSync(join(here, "fixtures", name), "utf8")
  return new JSDOM(html, { url }).window.document
}

export function domFromHtml(html: string, url: string): Document {
  return new JSDOM(html, { url }).window.document
}

export const FIXED_TIME = "2026-01-01T00:00:00.000Z"
