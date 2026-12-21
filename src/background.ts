// Event page (Firefox) / service worker (Chrome). Only job: the right-click
// menu. "Copy as JSON/Markdown" extract and copy without opening the popup;
// "Open extractor" opens the popup. No network, no page listeners.
import { api } from "./browser"
import { copyText } from "#clipboard"
import { MENU } from "./core/menu"
import { extractTab, jsonOf } from "./inject"

const ON_LINKEDIN = ["https://*.linkedin.com/*"] // filters where the menu shows; grants nothing
const CONTEXTS: ["page", "selection", "link", "image"] = ["page", "selection", "link", "image"]

function createMenu(): void {
  api.contextMenus.removeAll(() => {
    const base = { contexts: CONTEXTS, documentUrlPatterns: ON_LINKEDIN }
    api.contextMenus.create({ ...base, id: MENU.parent, title: "LinkedIn Extractor" })
    api.contextMenus.create({ ...base, parentId: MENU.parent, id: MENU.copyJson, title: "Copy as JSON" })
    api.contextMenus.create({ ...base, parentId: MENU.parent, id: MENU.copyMd, title: "Copy as Markdown" })
    api.contextMenus.create({ ...base, parentId: MENU.parent, id: "lix-sep", type: "separator" })
    api.contextMenus.create({ ...base, parentId: MENU.parent, id: MENU.open, title: "Open extractor…" })
  })
}

api.runtime.onInstalled.addListener(createMenu)
api.runtime.onStartup.addListener(createMenu)

// ---- clipboard: per-browser module, chosen at build time (build.mjs alias) ----
// ---- feedback: a short badge on the toolbar button --------------------------

function badge(tabId: number, ok: boolean, title: string): void {
  const a = api.action
  void a.setBadgeBackgroundColor({ tabId, color: ok ? "#0a7d2c" : "#b00020" })
  void a.setBadgeText({ tabId, text: ok ? "✓" : "!" })
  void a.setTitle({ tabId, title })
  setTimeout(() => {
    void a.setBadgeText({ tabId, text: "" })
    void a.setTitle({ tabId, title: "Extract this LinkedIn page" })
  }, ok ? 2500 : 6000)
}

api.contextMenus.onClicked.addListener((info, tab) => {
  const tabId = tab?.id
  if (tabId == null) return

  if (info.menuItemId === MENU.open) {
    // The popup extracts as soon as it opens. Called synchronously: Firefox only
    // allows openPopup() inside the user-action handler.
    api.action.openPopup().catch(() => badge(tabId, false, "Click the toolbar button to open the extractor."))
    return
  }

  if (info.menuItemId === MENU.copyJson || info.menuItemId === MENU.copyMd) {
    const asJson = info.menuItemId === MENU.copyJson
    void (async () => {
      try {
        const r = await extractTab(tabId)
        await copyText(asJson ? jsonOf(r) : r.markdown)
        const w = r.json.warnings.length
        badge(tabId, true, `Copied ${asJson ? "JSON" : "Markdown"}: ${r.title}${w ? ` (${w} field(s) not found)` : ""}`)
      } catch (e) {
        badge(tabId, false, `Copy failed: ${(e as Error).message}`)
      }
    })()
  }
})
