import { describe, expect, it } from "vitest"
import { extract } from "../src/core/extract"
import { extractCompany } from "../src/extractors/company"
import { FIXED_TIME, loadFixture } from "./helpers"

describe("company extractor", () => {
  it("About tab (EN) with the details list", () => {
    const url = "https://www.linkedin.com/company/acme-robotics/about/"
    const c = extractCompany(loadFixture("company-about-en.html", url), url, FIXED_TIME)
    expect(c).toMatchObject({
      page_type: "company",
      url: "https://www.linkedin.com/company/acme-robotics/",
      name: "Acme Robotics",
      tagline: "Robots that work safely next to people",
      industry: "Automation Machinery Manufacturing",
      size: "201-500 employees",
      headquarters: "Lyon, Auvergne-Rhône-Alpes",
      website: "https://acme-robotics.example/",
      about: "Acme Robotics designs and builds autonomous mobile robots for warehouses.\nFounded by two engineers in Lyon."
    })
    expect(c.warnings).toEqual([])
  })

  it("Home tab (FR) without details: industry/HQ null with a hint, rest from the top card", () => {
    const url = "https://www.linkedin.com/company/societe-imaginaire/"
    const c = extractCompany(loadFixture("company-home-fr.html", url), url, FIXED_TIME)
    expect(c).toMatchObject({
      name: "Société Imaginaire",
      tagline: "La facturation sans douleur",
      industry: null,
      headquarters: null,
      size: "51-200 employés",
      website: "https://societe-imaginaire.example/",
      about: "Nous éditons un logiciel de facturation pour les PME."
    })
    expect(c.warnings).toEqual([
      "industry (open the company's About tab for more): not found",
      "headquarters (open the company's About tab for more): not found"
    ])
  })

  it("Markdown drops the recommendation section", () => {
    const url = "https://www.linkedin.com/company/acme-robotics/about/"
    const { markdown } = extract(loadFixture("company-about-en.html", url), url, FIXED_TIME)
    expect(markdown).toMatch(/^# Acme Robotics/)
    expect(markdown).toContain("Automation Machinery Manufacturing")
    expect(markdown).not.toContain("Globex Labs")
  })
})
