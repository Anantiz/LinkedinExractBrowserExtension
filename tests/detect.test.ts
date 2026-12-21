import { describe, expect, it } from "vitest"
import { detectPage } from "../src/core/detect"

describe("detectPage", () => {
  it.each([
    ["https://www.linkedin.com/in/jane-doe/", "profile", "https://www.linkedin.com/in/jane-doe/"],
    ["https://fr.linkedin.com/in/jane-doe?trk=x#about", "profile", "https://www.linkedin.com/in/jane-doe/"],
    ["https://www.linkedin.com/in/jane-doe/details/experience/", "unknown", "https://www.linkedin.com/in/jane-doe/details/experience/"],
    ["https://www.linkedin.com/jobs/view/4012345678/?refId=abc", "job", "https://www.linkedin.com/jobs/view/4012345678/"],
    ["https://www.linkedin.com/jobs/view/staff-engineer-at-acme-4012345678", "job", "https://www.linkedin.com/jobs/view/4012345678/"],
    ["https://www.linkedin.com/jobs/search/?currentJobId=4012345678&keywords=rust", "job", "https://www.linkedin.com/jobs/view/4012345678/"],
    ["https://www.linkedin.com/jobs/collections/recommended/?currentJobId=42", "job", "https://www.linkedin.com/jobs/view/42/"],
    ["https://www.linkedin.com/jobs/search/?keywords=rust", "unknown", "https://www.linkedin.com/jobs/search/"],
    ["https://www.linkedin.com/company/acme-robotics/", "company", "https://www.linkedin.com/company/acme-robotics/"],
    ["https://www.linkedin.com/company/acme-robotics/about/", "company", "https://www.linkedin.com/company/acme-robotics/"],
    ["https://www.linkedin.com/feed/", "unknown", "https://www.linkedin.com/feed/"],
    ["https://example.com/in/jane/", "unknown", "https://example.com/in/jane/"],
    ["not a url", "unknown", "not a url"]
  ])("%s → %s", (url, type, canonical) => {
    const d = detectPage(url)
    expect(d.type).toBe(type)
    expect(d.canonicalUrl).toBe(canonical)
  })
})
