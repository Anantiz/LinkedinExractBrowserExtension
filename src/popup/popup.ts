import { api } from "../browser"
import { detectPage } from "../core/detect"
import { AUTO_KEY, AUTO_TTL_MS, isLinkedIn } from "../core/menu"
import { listToCSV, listToJSON } from "../lists/export"
import { listStore } from "../lists/storage"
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

async function doExtract(): Promise<void> {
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
}

extractBtn.addEventListener("click", () => void doExtract())

const HINT: Record<string, string> = {
  profile: "Profile page: Markdown + profile JSON.",
  job: "Job post: Markdown + job JSON.",
  company: "Company page: Markdown + company JSON (most fields on the About tab).",
  unknown: "LinkedIn page: Markdown + raw text (no structured fields for this page type)."
}

/** On open: say if this is not LinkedIn; otherwise name the page type, and auto-run if the right-click menu asked. */
async function init(): Promise<void> {
  const [tab] = await api.tabs.query({ active: true, currentWindow: true })
  // tab.url is visible because opening the popup grants activeTab.
  if (!isLinkedIn(tab?.url)) {
    extractBtn.disabled = true
    pageType.textContent = "not LinkedIn"
    status.textContent = "Not on LinkedIn. Open a LinkedIn profile, job or company page, then click again."
    return
  }
  const type = detectPage(tab?.url ?? "").type
  pageType.textContent = type === "unknown" ? "other page" : type
  status.textContent = HINT[type] ?? ""

  const flag = (await api.storage.local.get(AUTO_KEY))[AUTO_KEY] as number | undefined
  if (flag) {
    await api.storage.local.remove(AUTO_KEY)
    if (Date.now() - flag < AUTO_TTL_MS) await doExtract()
  }
}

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

// ---- Lists (M4) ----------------------------------------------------------

const store = listStore({
  get: key => api.storage.local.get(key) as Promise<Record<string, unknown>>,
  set: items => api.storage.local.set(items)
})

const NEW = "\u0000new"
const listSelect = $<HTMLSelectElement>("listSelect")
const newList = $<HTMLInputElement>("newList")
const listsEl = $<HTMLUListElement>("lists")

function button(label: string, onClick: (b: HTMLButtonElement) => void, cls = ""): HTMLButtonElement {
  const b = document.createElement("button")
  b.type = "button"
  b.textContent = label
  if (cls) b.className = cls
  b.addEventListener("click", () => onClick(b))
  return b
}

/** Two clicks to confirm: window.confirm() does not work in Firefox popups. */
function confirmButton(label: string, action: () => Promise<void>): HTMLButtonElement {
  let armed = false
  return button(
    label,
    async b => {
      if (!armed) {
        armed = true
        b.textContent = "Sure?"
        setTimeout(() => {
          armed = false
          b.textContent = label
        }, 2500)
        return
      }
      await action()
      await renderLists()
    },
    "danger"
  )
}

async function renderLists(selectName?: string): Promise<void> {
  const lists = await store.getLists()
  const names = Object.keys(lists).sort((a, b) => a.localeCompare(b))
  const selected = selectName ?? (listSelect.value && listSelect.value !== NEW ? listSelect.value : await store.lastList())

  listSelect.replaceChildren(
    ...names.map(n => new Option(`${n} (${lists[n]?.items.length ?? 0})`, n)),
    new Option("New list…", NEW)
  )
  listSelect.value = selected && names.includes(selected) ? selected : names.length ? (names[0] as string) : NEW
  newList.hidden = listSelect.value !== NEW

  $<HTMLParagraphElement>("noLists").hidden = names.length > 0
  listsEl.replaceChildren(
    ...names.map(n => {
      const list = lists[n]
      const li = document.createElement("li")
      const label = document.createElement("span")
      label.className = "name"
      label.textContent = `${n} (${list?.items.length ?? 0})`
      label.title = n
      const file = safeFilename(n, "list")
      li.append(
        label,
        button("JSON", () => list && void saveFile(`${file}.json`, listToJSON(list), "application/json")),
        button("CSV", () => list && void saveFile(`${file}.csv`, listToCSV(list), "text/csv")),
        confirmButton("Clear", () => store.clearList(n)),
        confirmButton("Delete", () => store.deleteList(n))
      )
      return li
    })
  )
}

listSelect.addEventListener("change", () => {
  newList.hidden = listSelect.value !== NEW
  if (!newList.hidden) newList.focus()
})

$<HTMLButtonElement>("addToList").addEventListener("click", async e => {
  if (!current) return
  const btn = e.currentTarget as HTMLButtonElement
  const name = listSelect.value === NEW ? newList.value : listSelect.value
  try {
    const r = await store.addToList(name, current.json)
    newList.value = ""
    await renderLists(r.name)
    flash(btn, r.updated ? "Updated" : "Added")
    status.textContent = `${r.updated ? "Updated in" : "Added to"} "${r.name}" (${r.count} item${r.count === 1 ? "" : "s"}).`
  } catch (err) {
    status.textContent = (err as Error).message
  }
})

void renderLists()
void init()
