import { api } from "../browser"
import { detectPage } from "../core/detect"
import { isLinkedIn } from "../core/menu"
import { extractTab, jsonOf } from "../inject"
import { listToCSV, listToJSON } from "../lists/export"
import { listStore } from "../lists/storage"
import type { ExtractionResult } from "../types"
import { copyText, safeFilename, saveFile } from "./files"

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T

const extractBtn = $<HTMLButtonElement>("extract")
const status = $<HTMLParagraphElement>("status")
const pageType = $<HTMLSpanElement>("pageType")
const preview = $<HTMLPreElement>("preview")
const resTitle = $<HTMLDivElement>("resTitle")
const resSub = $<HTMLDivElement>("resSub")
const actionBtns = ["copyJson", "copyMd", "saveJson", "saveMd", "addToList"].map(id => $<HTMLButtonElement>(id))

const TYPE_LABEL: Record<string, string> = { profile: "Profile", job: "Job post", company: "Company", unknown: "Other page" }

let tabId: number | null = null
let current: ExtractionResult | null = null

const view = () => document.querySelector<HTMLInputElement>("input[name=view]:checked")?.value ?? "json"

function render(): void {
  if (current) preview.textContent = view() === "json" ? jsonOf(current) : current.markdown
}

function flash(btn: HTMLButtonElement, text: string): void {
  const orig = btn.textContent
  btn.textContent = text
  btn.classList.add("ok")
  setTimeout(() => {
    btn.textContent = orig
    btn.classList.remove("ok")
  }, 1200)
}

function setBusy(busy: boolean): void {
  extractBtn.disabled = busy
  for (const b of actionBtns) b.disabled = busy || !current
}

function showWarnings(warnings: string[]): void {
  const box = $<HTMLDetailsElement>("warnings")
  box.hidden = warnings.length === 0
  $<HTMLElement>("warnSummary").textContent = `${warnings.length} field${warnings.length === 1 ? "" : "s"} not found`
  $<HTMLUListElement>("warnList").replaceChildren(
    ...warnings.map(w => Object.assign(document.createElement("li"), { textContent: w }))
  )
}

/** Extract from the tab the popup was opened on. Opening the popup is the user's click (activeTab). */
async function doExtract(): Promise<void> {
  if (tabId == null) return
  setBusy(true)
  resTitle.textContent = "Reading the page…"
  status.textContent = ""
  try {
    current = await extractTab(tabId)
    resTitle.textContent = current.title
    resSub.textContent = current.json.url
    resTitle.title = current.title
    pageType.textContent = TYPE_LABEL[current.json.page_type] ?? current.json.page_type
    showWarnings(current.json.warnings)
    render()
  } catch (e) {
    current = null
    resTitle.textContent = "Could not read this page"
    status.textContent = `${(e as Error).message} Reload the LinkedIn tab and try again.`
  } finally {
    setBusy(false)
  }
}

extractBtn.addEventListener("click", () => void doExtract())
for (const r of Array.from(document.querySelectorAll("input[name=view]"))) r.addEventListener("change", render)

const stem = () => safeFilename(current?.title ?? "linkedin-page")

$<HTMLButtonElement>("copyJson").addEventListener("click", async e => {
  const b = e.currentTarget as HTMLButtonElement
  if (current) flash(b, (await copyText(jsonOf(current))) ? "Copied ✓" : "Copy failed")
})
$<HTMLButtonElement>("copyMd").addEventListener("click", async e => {
  const b = e.currentTarget as HTMLButtonElement
  if (current) flash(b, (await copyText(current.markdown)) ? "Copied ✓" : "Copy failed")
})
$<HTMLButtonElement>("saveJson").addEventListener("click", () => {
  if (current) void saveFile(`${stem()}.json`, jsonOf(current), "application/json")
})
$<HTMLButtonElement>("saveMd").addEventListener("click", () => {
  if (current) void saveFile(`${stem()}.md`, current.markdown, "text/markdown")
})

// ---- Lists ------------------------------------------------------------------

const store = listStore({
  get: key => api.storage.local.get(key) as Promise<Record<string, unknown>>,
  set: items => api.storage.local.set(items)
})

const NEW = "\u0000new"
const listSelect = $<HTMLSelectElement>("listSelect")
const newList = $<HTMLInputElement>("newList")
const listsEl = $<HTMLUListElement>("lists")

function button(label: string, onClick: (b: HTMLButtonElement) => void, cls = "", title = ""): HTMLButtonElement {
  const b = document.createElement("button")
  b.type = "button"
  b.textContent = label
  if (cls) b.className = cls
  if (title) b.title = title
  b.addEventListener("click", () => onClick(b))
  return b
}

/** Two clicks to confirm: window.confirm() does not work in Firefox popups. */
function confirmButton(label: string, title: string, action: () => Promise<void>): HTMLButtonElement {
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
    "danger",
    title
  )
}

async function renderLists(selectName?: string): Promise<void> {
  const lists = await store.getLists()
  const names = Object.keys(lists).sort((a, b) => a.localeCompare(b))
  const selected = selectName ?? (listSelect.value && listSelect.value !== NEW ? listSelect.value : await store.lastList())

  listSelect.replaceChildren(
    ...names.map(n => new Option(`${n} (${lists[n]?.items.length ?? 0})`, n)),
    new Option("＋ New list…", NEW)
  )
  listSelect.value = selected && names.includes(selected) ? selected : names.length ? (names[0] as string) : NEW
  newList.hidden = listSelect.value !== NEW
  listSelect.hidden = names.length === 0
  if (names.length === 0) newList.placeholder = "Name a new list"

  $<HTMLParagraphElement>("noLists").hidden = names.length > 0
  listsEl.replaceChildren(
    ...names.map(n => {
      const list = lists[n]
      const li = document.createElement("li")
      const label = Object.assign(document.createElement("span"), { className: "name", textContent: n, title: n })
      const count = Object.assign(document.createElement("span"), {
        className: "count",
        textContent: String(list?.items.length ?? 0)
      })
      const file = safeFilename(n, "list")
      li.append(
        label,
        count,
        button("JSON", () => list && void saveFile(`${file}.json`, listToJSON(list), "application/json"), "", "Export as JSON"),
        button("CSV", () => list && void saveFile(`${file}.csv`, listToCSV(list), "text/csv"), "", "Export as CSV"),
        confirmButton("Clear", "Remove all items", () => store.clearList(n)),
        confirmButton("✕", "Delete list", () => store.deleteList(n))
      )
      return li
    })
  )
}

listSelect.addEventListener("change", () => {
  newList.hidden = listSelect.value !== NEW
  if (!newList.hidden) newList.focus()
})

async function addCurrent(btn: HTMLButtonElement): Promise<void> {
  if (!current) return
  const name = listSelect.hidden || listSelect.value === NEW ? newList.value : listSelect.value
  try {
    const r = await store.addToList(name, current.json)
    newList.value = ""
    await renderLists(r.name)
    flash(btn, r.updated ? "Updated ✓" : "Added ✓")
    status.textContent = `${r.updated ? "Updated in" : "Added to"} "${r.name}" (${r.count} item${r.count === 1 ? "" : "s"}).`
  } catch (err) {
    status.textContent = (err as Error).message === "List name is empty." ? "Type a name for the new list." : (err as Error).message
    newList.focus()
  }
}

const addBtn = $<HTMLButtonElement>("addToList")
addBtn.addEventListener("click", () => void addCurrent(addBtn))
newList.addEventListener("keydown", e => {
  if (e.key === "Enter") void addCurrent(addBtn)
})

// ---- Start --------------------------------------------------------------------

/** On open: "Not on LinkedIn", or extract right away (opening the popup is the click). */
async function init(): Promise<void> {
  setBusy(true)
  const [tab] = await api.tabs.query({ active: true, currentWindow: true })
  // tab.url is visible because opening the popup grants activeTab.
  if (tab?.id == null || !isLinkedIn(tab.url)) {
    $<HTMLElement>("notLinkedIn").hidden = false
    pageType.textContent = "Not LinkedIn"
    return
  }
  tabId = tab.id
  $<HTMLElement>("main").hidden = false
  pageType.textContent = TYPE_LABEL[detectPage(tab.url ?? "").type] ?? ""
  await doExtract()
}

void renderLists()
void init()
