import { api } from "../browser"
import type { ExtractionResult } from "../types"
import { copyText, safeFilename, saveFile } from "./files"

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const extractBtn = $<HTMLButtonElement>("extract")
const status = $<HTMLParagraphElement>("status")
const pageType = $<HTMLSpanElement>("pageType")
const resultEl = $<HTMLElement>("result")
const preview = $<HTMLPreElement>("preview")

let current: ExtractionResult | null = null

const jsonText = () => (current ? `${JSON.stringify(current.json, null, 2)}\n` : "")
const view = () => (document.querySelector<HTMLInputElement>("input[name=view]:checked")?.value ?? "md")

function render(): void {
  if (!current) return
  preview.textContent = view() === "json" ? jsonText() : current.markdown
}

function flash(btn: HTMLButtonElement, text: string): void {
  const orig = btn.textContent
  btn.textContent = text
  setTimeout(() => {
    btn.textContent = orig
  }, 1200)
}

/** Inject content.js into the active tab (activeTab grant) and run the extractors. */
async function runExtraction(): Promise<ExtractionResult> {
  const [tab] = await api.tabs.query({ active: true, currentWindow: true })
  if (tab?.id == null) throw new Error("No active tab.")
  const target = { tabId: tab.id }
  await api.scripting.executeScript({ target, files: ["content.js"] })
  const [res] = await api.scripting.executeScript({
    target,
    func: () => (globalThis as unknown as { __lix: { run: () => unknown } }).__lix.run()
  })
  const out = res?.result as ExtractionResult | undefined
  if (!out?.markdown) throw new Error("Nothing came back from the page.")
  return out
}

extractBtn.addEventListener("click", async () => {
  extractBtn.disabled = true
  status.textContent = "Extracting…"
  try {
    current = await runExtraction()
    pageType.textContent = current.json.page_type
    resultEl.hidden = false
    render()
    const copied = await copyText(current.markdown)
    const w = current.json.warnings.length
    status.textContent =
      (copied ? "Markdown copied to the clipboard." : "Extracted (clipboard copy failed, use Copy).") +
      (w ? `\n${w} field(s) not found, see "warnings" in the JSON.` : "")
  } catch (e) {
    status.textContent = `Could not extract: ${(e as Error).message}\nOpen a LinkedIn page and try again.`
  } finally {
    extractBtn.disabled = false
  }
})

for (const r of Array.from(document.querySelectorAll("input[name=view]"))) r.addEventListener("change", render)

const stem = () => safeFilename(current?.title ?? "linkedin-page")

$<HTMLButtonElement>("copyMd").addEventListener("click", async e => {
  if (current) flash(e.currentTarget as HTMLButtonElement, (await copyText(current.markdown)) ? "Copied" : "Copy failed")
})
$<HTMLButtonElement>("copyJson").addEventListener("click", async e => {
  if (current) flash(e.currentTarget as HTMLButtonElement, (await copyText(jsonText())) ? "Copied" : "Copy failed")
})
$<HTMLButtonElement>("saveMd").addEventListener("click", () => {
  if (current) void saveFile(`${stem()}.md`, current.markdown, "text/markdown")
})
$<HTMLButtonElement>("saveJson").addEventListener("click", () => {
  if (current) void saveFile(`${stem()}.json`, jsonText(), "application/json")
})
