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

async function bundle(entry: string, target = "chrome"): Promise<string> {
  const r = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: "iife",
    logLevel: "silent",
    alias: { "#clipboard": `./src/clipboard.${target}.ts` }
  })
  return r.outputFiles[0]?.text ?? ""
}

describe("hard rules", () => {
  it("content script bundle has no network or automation APIs (R1, R2)", async () => {
    const code = await bundle("src/content.ts")
    for (const re of [...NETWORK, ...AUTOMATION]) expect(code, String(re)).not.toMatch(re)
  })

  it.each(["src/popup/popup.ts", "src/background.ts"])("%s bundle has no network APIs (R1)", async entry => {
    const code = await bundle(entry)
    for (const re of NETWORK) expect(code, String(re)).not.toMatch(re)
  })

  it("Firefox background bundle has no network APIs (R1)", async () => {
    const code = await bundle("src/background.ts", "firefox")
    for (const re of NETWORK) expect(code, String(re)).not.toMatch(re)
  })

  it("background registers no page listeners (R3: runs only on click)", async () => {
    const code = await bundle("src/background.ts")
    expect(code).not.toMatch(/tabs\.onUpdated|webNavigation|onBeforeRequest|alarms|setInterval/)
  })

  it("manifest: click-only, no host permissions, no content scripts, no background (R3)", () => {
    const m = JSON.parse(readFileSync("src/manifest.json", "utf8"))
    expect(m.manifest_version).toBe(3)
    expect(m.host_permissions).toBeUndefined()
    expect(m.content_scripts).toBeUndefined()
    // Only an event page for the right-click menu; no persistent background.
    expect(m.background).toEqual({ scripts: ["background.js"] })
    expect(m.background.persistent).toBeUndefined()
    expect(m.permissions).toContain("activeTab")
    expect(m.permissions).toContain("scripting")
    expect(m.permissions).not.toContain("tabs")
    expect(m.permissions).not.toContain("webRequest")
    expect(m.content_security_policy.extension_pages).toContain("connect-src 'none'")
  })
})
