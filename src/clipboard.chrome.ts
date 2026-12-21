// Chrome: service workers have no clipboard, so an offscreen extension page copies.
import { api } from "./browser"
import { COPY_MSG } from "./core/menu"

export async function copyText(text: string): Promise<void> {
  const off = (api as unknown as { offscreen: typeof chrome.offscreen }).offscreen
  if (!(await off.hasDocument())) {
    await off.createDocument({
      url: "offscreen.html",
      reasons: [chrome.offscreen.Reason.CLIPBOARD],
      justification: "Copy the extracted page to the clipboard."
    })
  }
  const ok = await api.runtime.sendMessage({ type: COPY_MSG, text })
  if (ok !== true) throw new Error("Clipboard copy failed.")
}
