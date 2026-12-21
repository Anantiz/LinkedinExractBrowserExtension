// Injected on click via scripting.executeScript (never declared as a content
// script). Defines __lix in the extension's isolated world, invisible to the
// page; the popup then calls __lix.run(). See DECISIONS.md #3.
import { extract } from "./core/extract"

;(globalThis as unknown as { __lix: unknown }).__lix = {
  run: () => extract(document, location.href)
}
