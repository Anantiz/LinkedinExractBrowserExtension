// Event page (Firefox) / service worker (Chrome). Its only job: the right-click
// "Extract this LinkedIn page" entry, which opens the popup and asks it to
// extract. No network, no tabs access, no listeners on page loads.
import { api } from "./browser"
import { AUTO_KEY, MENU_ID } from "./core/menu"

function createMenu(): void {
  api.contextMenus.removeAll(() => {
    api.contextMenus.create({
      id: MENU_ID,
      title: "Extract this LinkedIn page",
      contexts: ["page", "selection", "link", "image"],
      // Only shown on LinkedIn. This filters the menu; it grants no access.
      documentUrlPatterns: ["https://*.linkedin.com/*"]
    })
  })
}

api.runtime.onInstalled.addListener(createMenu)
api.runtime.onStartup.addListener(createMenu)

api.contextMenus.onClicked.addListener(info => {
  if (info.menuItemId !== MENU_ID) return
  // Both calls start synchronously: Firefox only allows openPopup() inside the
  // user-action handler, before any await. The click also grants activeTab.
  const flag = api.storage.local.set({ [AUTO_KEY]: Date.now() })
  api.action.openPopup().catch(async () => {
    await flag
    await api.storage.local.remove(AUTO_KEY)
  })
})
