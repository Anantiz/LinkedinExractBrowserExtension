import { describe, expect, it } from "vitest"
import { extract } from "../src/core/extract"
import { extractJob } from "../src/extractors/job"
import type { JobResult } from "../src/types"
import { domFromHtml, FIXED_TIME, loadFixture } from "./helpers"

describe("job extractor", () => {
  it("standalone /jobs/view/ page (EN)", () => {
    const url = "https://www.linkedin.com/jobs/view/4012345678/?refId=abc"
    const j = extractJob(loadFixture("job-view-en.html", url), url, FIXED_TIME)
    expect(j).toMatchObject({
      page_type: "job",
      url: "https://www.linkedin.com/jobs/view/4012345678/",
      job_id: "4012345678",
      title: "Senior Rust Engineer",
      company: "Acme Robotics",
      location: "Lyon, Auvergne-Rhône-Alpes, France",
      workplace_type: "Hybrid",
      employment_type: "Full-time",
      posted: "Reposted 2 weeks ago",
      applicants: "Over 100 applicants"
    })
    expect(j.description).toBe(
      "Who we are\nAcme Robotics builds fleets of warehouse robots.\nWhat you will do\nOwn the real-time control service in Rust\nMentor two engineers"
    )
    expect(j.warnings).toEqual([])
    expect(j.raw_text).not.toContain("Other job") // outside the panel
  })

  it("search results side panel (FR): reads the panel, not the list", () => {
    const url = "https://www.linkedin.com/jobs/search/?currentJobId=4099887766&keywords=go"
    const j = extractJob(loadFixture("job-search-fr.html", url), url, FIXED_TIME)
    expect(j).toMatchObject({
      url: "https://www.linkedin.com/jobs/view/4099887766/",
      job_id: "4099887766",
      title: "Ingénieur Backend Go",
      company: "Société Imaginaire",
      location: "Bordeaux, Nouvelle-Aquitaine, France",
      workplace_type: "Hybride",
      employment_type: "CDI",
      posted: "il y a 3 jours",
      applicants: "27 candidats",
      description: "Nous cherchons un ingénieur backend pour notre plateforme de facturation.\nStack : Go, PostgreSQL, Kafka."
    })
    expect(j.raw_text).not.toContain("Autre Société")
    expect(j.warnings).toEqual([])
  })

  it("Markdown keeps job chips (salary, workplace) but drops action buttons", () => {
    const url = "https://www.linkedin.com/jobs/view/4012345678/"
    const { markdown } = extract(loadFixture("job-view-en.html", url), url, FIXED_TIME)
    expect(markdown).toContain("€70K/yr - €85K/yr")
    expect(markdown).toContain("Hybrid")
    expect(markdown).not.toContain("Easy Apply")
    expect(markdown).not.toContain("see more")
    expect(markdown).not.toContain("Matches your job preferences")
  })

  it("Markdown on the search page covers the panel only", () => {
    const url = "https://www.linkedin.com/jobs/search/?currentJobId=4099887766"
    const r = extract(loadFixture("job-search-fr.html", url), url, FIXED_TIME)
    expect(r.markdown).toMatch(/^# Ingénieur Backend Go/)
    expect(r.markdown).toContain("Stack : Go, PostgreSQL, Kafka.")
    expect(r.markdown).not.toContain("Autre Société")
  })

  it("missing pieces are null with warnings", () => {
    const url = "https://www.linkedin.com/jobs/view/5/"
    const doc = domFromHtml(
      "<title>Plain Job | Some Co | LinkedIn</title><main><h1>Plain Job</h1><div id='job-details'><p>Do things.</p></div></main>",
      url
    )
    const j = extract(doc, url, FIXED_TIME).json as JobResult
    expect(j.title).toBe("Plain Job")
    expect(j.company).toBe("Some Co") // from document.title on /jobs/view/
    expect(j.description).toBe("Do things.")
    expect(j.location).toBeNull()
    expect(j.posted).toBeNull()
    expect(j.warnings).toEqual(
      expect.arrayContaining(["location: not found", "posted: not found", "applicants: not found", "workplace_type: not found"])
    )
  })
})
