// Run the extractors in a tab. Used by the popup and the right-click menu; both
// only call it right after a user click, which grants activeTab for that tab.
import { api } from "./browser"
import type { ExtractionResult } from "./types"

export async function extractTab(tabId: number): Promise<ExtractionResult> {
  const target = { tabId }
  await api.scripting.executeScript({ target, files: ["content.js"] })
  const [res] = await api.scripting.executeScript({
    target,
    func: () => (globalThis as unknown as { __lix: { run: () => unknown } }).__lix.run()
  })
  const out = res?.result as ExtractionResult | undefined
  if (!out?.markdown) throw new Error("Nothing came back from the page.")
  return out
}

export const jsonOf = (r: ExtractionResult) => `${JSON.stringify(r.json, null, 2)}\n`
