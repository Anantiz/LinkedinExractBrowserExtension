// Builds dist/firefox and dist/chrome from the same sources.
// Usage: node build.mjs [--watch]
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import * as esbuild from "esbuild"

const watch = process.argv.includes("--watch")
const targets = ["firefox", "chrome"]

const manifest = JSON.parse(await readFile("src/manifest.json", "utf8"))
const pkg = JSON.parse(await readFile("package.json", "utf8"))
manifest.version = pkg.version

async function writeStatic() {
  for (const t of targets) {
    const out = `dist/${t}`
    await mkdir(out, { recursive: true })
    const m = structuredClone(manifest)
    if (t === "chrome") {
      delete m.browser_specific_settings
      // Chrome MV3 wants a service worker; Firefox MV3 uses an event page.
      m.background = { service_worker: "background.js" }
      // Service workers have no clipboard; an offscreen page does the copy.
      m.permissions.push("offscreen")
      await cp("src/offscreen.html", `${out}/offscreen.html`)
    }
    await writeFile(`${out}/manifest.json`, `${JSON.stringify(m, null, 2)}\n`)
    await cp("src/popup/popup.html", `${out}/popup.html`)
    await cp("src/popup/popup.css", `${out}/popup.css`)
  }
}

await rm("dist", { recursive: true, force: true })
await writeStatic()

const contexts = await Promise.all(
  targets.map(t =>
    esbuild.context({
      entryPoints: { popup: "src/popup/popup.ts", content: "src/content.ts", background: "src/background.ts", offscreen: "src/offscreen.ts" },
      outdir: `dist/${t}`,
      bundle: true,
      format: "iife",
      target: t === "firefox" ? "firefox142" : "chrome120",
      // Per-browser clipboard for the background: Firefox has a DOM there, Chrome uses an offscreen page.
      alias: { "#clipboard": `./src/clipboard.${t}.ts` },
      minify: false,
      sourcemap: false,
      legalComments: "none",
      logLevel: "info"
    })
  )
)

if (watch) {
  await Promise.all(contexts.map(c => c.watch()))
} else {
  await Promise.all(contexts.map(c => c.rebuild()))
  await Promise.all(contexts.map(c => c.dispose()))
}
