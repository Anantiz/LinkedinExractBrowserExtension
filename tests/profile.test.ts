import { describe, expect, it } from "vitest"
import { extract } from "../src/core/extract"
import { extractProfile } from "../src/extractors/profile"
import type { ProfileResult } from "../src/types"
import { domFromHtml, FIXED_TIME, loadFixture } from "./helpers"

function profile(fixture: string, url: string): ProfileResult {
  return extractProfile(loadFixture(fixture, url), url, FIXED_TIME)
}

describe("profile extractor", () => {
  it("long English profile", () => {
    const p = profile("profile-long-en.html", "https://www.linkedin.com/in/jane-exampleton/?trk=x")
    expect(p.page_type).toBe("profile")
    expect(p.url).toBe("https://www.linkedin.com/in/jane-exampleton/")
    expect(p.profile_url).toBe(p.url)
    expect(p.extracted_at).toBe(FIXED_TIME)
    expect(p.name).toBe("Jane Exampleton")
    expect(p.headline).toBe("Staff Robotics Engineer at Acme Robotics | Motion planning, ROS 2")
    expect(p.location).toBe("Lyon, Auvergne-Rhône-Alpes, France")
    expect(p.current_role).toBe("Staff Robotics Engineer")
    expect(p.current_company).toBe("Acme Robotics")
    expect(p.about).toBe(
      "I build robots that move safely around people.\nTen years of motion planning, from research prototypes to fleets in production."
    )
    expect(p.experience).toHaveLength(4)
    expect(p.experience[0]).toEqual({
      title: "Staff Robotics Engineer",
      company: "Acme Robotics",
      dates: "Mar 2022 - Present · 2 yrs 10 mos",
      location: "Hybrid",
      description: "Lead the motion planning team (8 engineers). Shipped collision-aware planner to 400 robots."
    })
    expect(p.experience[1]).toMatchObject({ title: "Senior Robotics Engineer", company: "Acme Robotics", description: null })
    expect(p.experience[2]).toEqual({
      title: "Research Engineer",
      company: "Globex Labs",
      dates: "Sep 2015 - Oct 2018 · 3 yrs 2 mos",
      location: "Grenoble, France",
      description: "Built a grasp-planning research platform.\nPublished 4 papers."
    })
    expect(p.experience[3]).toMatchObject({ title: "Robotics Intern", company: "Initech", location: null })
    expect(p.education).toEqual([
      { school: "Université Exemple", degree: "Master's degree, Robotics", dates: "2013 - 2015", description: "Thesis on legged locomotion." },
      { school: "Lycée Fictif", degree: null, dates: "2008 - 2011", description: null }
    ])
    expect(p.skills).toEqual(["Motion Planning", "ROS 2", "C++"])
    expect(p.warnings).toEqual([])
    expect(p.raw_text).toContain("Globex Labs")
    expect(p.raw_text).not.toContain("My Network")
  })

  it("French profile without id anchors (heading-text fallback)", () => {
    const p = profile("profile-fr.html", "https://fr.linkedin.com/in/lucien-fictif/")
    expect(p.url).toBe("https://www.linkedin.com/in/lucien-fictif/")
    expect(p.name).toBe("Lucien Fictif")
    expect(p.headline).toBe("Développeur backend chez Société Imaginaire · Go, PostgreSQL")
    expect(p.location).toBe("Bordeaux, Nouvelle-Aquitaine, France")
    expect(p.current_role).toBe("Développeur backend")
    expect(p.current_company).toBe("Société Imaginaire")
    expect(p.about).toBe("Développeur passionné par les systèmes distribués.\nJ’aime le code simple et les tests qui ne mentent pas.")
    expect(p.experience).toEqual([
      {
        title: "Développeur backend",
        company: "Société Imaginaire",
        dates: "janv. 2021 - aujourd’hui · 4 ans",
        location: "Bordeaux, Nouvelle-Aquitaine, France · Hybride",
        description: "Conception d’API de facturation en Go.\nMigration vers PostgreSQL 16."
      },
      {
        title: "Développeur stagiaire",
        company: "Entreprise Exemple",
        dates: "mars 2020 - août 2020 · 6 mois",
        location: "Toulouse, France",
        description: null
      }
    ])
    expect(p.education).toEqual([
      { school: "École Supérieure Fictive", degree: "Diplôme d’ingénieur, Informatique", dates: "2017 - 2020", description: null }
    ])
    expect(p.skills).toEqual(["Go", "PostgreSQL", "Kubernetes"])
    expect(p.warnings).toEqual([])
  })

  it("sparse profile: missing fields are null with warnings, never guessed", () => {
    const p = profile("profile-sparse-en.html", "https://www.linkedin.com/in/sam-placeholder/")
    expect(p.name).toBe("Sam Placeholder")
    expect(p.headline).toBe("Student")
    expect(p.location).toBeNull()
    expect(p.about).toBeNull()
    expect(p.current_role).toBeNull()
    expect(p.current_company).toBeNull()
    expect(p.experience).toEqual([
      { title: "Volunteer", company: "Local Food Bank", dates: null, location: null, description: null }
    ])
    expect(p.education).toEqual([])
    expect(p.skills).toBeNull()
    expect(p.warnings).toEqual(
      expect.arrayContaining([
        "location: not found",
        "about: not found",
        "current_role: not found",
        "education: section not found",
        "skills: section not visible"
      ])
    )
  })

  it("falls back to document.title for the name when there is no h1", () => {
    const doc = domFromHtml("<title>(9+) Ada Sample | LinkedIn</title><main><p>x</p></main>", "https://www.linkedin.com/in/ada/")
    const p = extractProfile(doc, "https://www.linkedin.com/in/ada/", FIXED_TIME)
    expect(p.name).toBe("Ada Sample")
  })

  it("finds the top card when the name is an h2 (newer layout)", () => {
    const html = `<title>(2) Ada Sample | LinkedIn</title><main>
      <section><h2>Something else</h2></section>
      <section><div><h2>Ada Sample</h2><p>· 3rd</p><p>CEO / Co-Founder</p><p>Paris, France</p><p><a href="#">Contact info</a></p></div></section></main>`
    const p = extractProfile(domFromHtml(html, "https://www.linkedin.com/in/ada/"), "https://www.linkedin.com/in/ada/", FIXED_TIME)
    expect(p.name).toBe("Ada Sample")
    expect(p.headline).toBe("CEO / Co-Founder")
    expect(p.location).toBe("Paris, France")
  })

  it("never crashes when every selector breaks: Markdown and raw_text still come out", () => {
    const doc = domFromHtml("<main><div><div>Only text, nothing structured</div></div></main>", "https://www.linkedin.com/in/x/")
    const r = extract(doc, "https://www.linkedin.com/in/x/", FIXED_TIME)
    const p = r.json as ProfileResult
    expect(p.page_type).toBe("profile")
    expect(p.name).toBeNull()
    expect(p.experience).toEqual([])
    expect(p.raw_text).toBe("Only text, nothing structured")
    expect(r.markdown).toContain("Only text, nothing structured")
    expect(p.warnings.length).toBeGreaterThan(3)
  })
})
