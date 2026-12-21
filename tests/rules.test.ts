// Guards for the hard rules in SPEC.md §1 that can be checked statically.
import { readFileSync } from "node:fs"
import * as esbuild from "esbuild"
import { describe, expect, it } from "vitest"

const NETWORK = [
  /\bfetch\s*\(/,
  /XMLHttpRequest/,
  /WebSocket/,
  /sendBeacon/,
  /EventSource/,
  /importScripts/,
  /\bnew\s+Image\s*\(/,
  /RTCPeerConnection/,
  /\.src\s*=/,
  /window\.open\s*\(/,
  /location\.(assign|replace|href\s*=)/
]
// Rule R2/R4: nothing that clicks, scrolls or dispatches events on the page.
const AUTOMATION = [/\.click\s*\(\s*\)/, /scrollIntoView|scrollTo\s*\(|scrollBy\s*\(/, /dispatchEvent/]

async function bundle(entry: string): Promise<string> {
  const r = await esbuild.build({ entryPoints: [entry], bundle: true, write: false, format: "iife", logLevel: "silent" })
  return r.outputFiles[0]?.text ?? ""
}

describe("hard rules", () => {
  it("content script bundle has no network or automation APIs (R1, R2)", async () => {
    const code = await bundle("src/content.ts")
    for (const re of [...NETWORK, ...AUTOMATION]) expect(code, String(re)).not.toMatch(re)
  })

  it("popup bundle has no network APIs (R1)", async () => {
    const code = await bundle("src/popup/popup.ts")
    for (const re of NETWORK) expect(code, String(re)).not.toMatch(re)
  })

  it("manifest: click-only, no host permissions, no content scripts, no background (R3)", () => {
    const m = JSON.parse(readFileSync("manifest.json", "utf8"))
    expect(m.manifest_version).toBe(3)
    expect(m.host_permissions).toBeUndefined()
    expect(m.content_scripts).toBeUndefined()
    expect(m.background).toBeUndefined()
    expect(m.permissions).toContain("activeTab")
    expect(m.permissions).toContain("scripting")
    expect(m.permissions).not.toContain("tabs")
    expect(m.permissions).not.toContain("webRequest")
    expect(m.content_security_policy.extension_pages).toContain("connect-src 'none'")
  })
})
