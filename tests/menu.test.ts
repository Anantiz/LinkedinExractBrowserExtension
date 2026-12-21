import { describe, expect, it } from "vitest"
import { isLinkedIn } from "../src/core/menu"

describe("isLinkedIn", () => {
  it.each([
    ["https://www.linkedin.com/in/x/", true],
    ["https://fr.linkedin.com/company/y/", true],
    ["http://www.linkedin.com/", false],
    ["https://linkedin.com.evil.example/", false],
    ["https://example.com/linkedin.com", false],
    ["about:newtab", false],
    [undefined, false]
  ])("%s → %s", (url, ok) => expect(isLinkedIn(url)).toBe(ok))
})
