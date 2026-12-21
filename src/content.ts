// Injected on click via scripting.executeScript. Defines a function in the
// extension's isolated world; the popup calls it in a second executeScript.
// M0: just report the URL.
;(globalThis as unknown as { __lix: unknown }).__lix = {
  run: () => ({ url: location.href })
}
