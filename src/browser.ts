// Thin wrapper: Firefox exposes `browser`, Chrome exposes `chrome`. In MV3 both
// return promises for every API used here. See DECISIONS.md #4.
declare const browser: typeof chrome | undefined

export const api: typeof chrome =
  typeof browser !== "undefined" && browser?.runtime ? browser : chrome
