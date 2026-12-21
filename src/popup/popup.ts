import { api } from "../browser"

const status = document.getElementById("status") as HTMLParagraphElement

document.getElementById("extract")?.addEventListener("click", async () => {
  const [tab] = await api.tabs.query({ active: true, currentWindow: true })
  if (tab?.id == null) return
  await api.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] })
  const [res] = await api.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => (globalThis as unknown as { __lix: { run: () => unknown } }).__lix.run()
  })
  console.log("[lix] page URL:", (res?.result as { url: string }).url)
  status.textContent = (res?.result as { url: string }).url
})
