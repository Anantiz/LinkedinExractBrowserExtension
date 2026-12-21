import { describe, expect, it } from "vitest"
import { listToCSV, listToJSON } from "../src/lists/export"
import { type Lists, upsert } from "../src/lists/model"
import { type Area, listStore } from "../src/lists/storage"
import type { GenericResult, JobResult } from "../src/types"

function memArea(): Area & { data: Record<string, unknown> } {
  const data: Record<string, unknown> = {}
  return {
    data,
    async get(k) {
      return k in data ? { [k]: structuredClone(data[k]) } : {}
    },
    async set(items) {
      Object.assign(data, structuredClone(items))
    }
  }
}

const job = (over: Partial<JobResult> = {}): JobResult => ({
  page_type: "job",
  url: "https://www.linkedin.com/jobs/view/1/",
  source_url: "https://www.linkedin.com/jobs/search/?currentJobId=1",
  extracted_at: "2026-01-01T00:00:00.000Z",
  raw_text: "lots of text",
  warnings: ["posted: not found"],
  job_id: "1",
  title: "Engineer",
  company: "Acme, Inc.",
  location: "Lyon",
  workplace_type: "Hybrid",
  employment_type: null,
  posted: null,
  applicants: null,
  description: 'Line 1\nSays "hi"',
  ...over
})

describe("lists", () => {
  it("adds, then updates in place on the same URL (dedup)", async () => {
    const store = listStore(memArea())
    const a = await store.addToList("  Jobs  to apply ", job())
    expect(a).toMatchObject({ name: "Jobs to apply", updated: false, count: 1 })
    await store.addToList("Jobs to apply", job({ url: "https://www.linkedin.com/jobs/view/2/", job_id: "2" }))
    const b = await store.addToList("Jobs to apply", job({ title: "Senior Engineer" }))
    expect(b).toMatchObject({ updated: true, count: 2 })
    const lists = await store.getLists()
    expect(lists["Jobs to apply"]?.items.map(i => (i as JobResult).title)).toEqual(["Senior Engineer", "Engineer"])
    expect(await store.lastList()).toBe("Jobs to apply")
  })

  it("clears and deletes lists", async () => {
    const store = listStore(memArea())
    await store.addToList("A", job())
    await store.addToList("B", job())
    await store.clearList("A")
    await store.deleteList("B")
    const lists = await store.getLists()
    expect(Object.keys(lists)).toEqual(["A"])
    expect(lists.A?.items).toEqual([])
  })

  it("rejects an empty name", async () => {
    await expect(listStore(memArea()).addToList("   ", job())).rejects.toThrow()
  })

  it("keeps created_at and bumps updated_at", () => {
    let lists: Lists = {}
    lists = upsert(lists, "L", job(), "t1").lists
    lists = upsert(lists, "L", job(), "t2").lists
    expect(lists.L).toMatchObject({ created_at: "t1", updated_at: "t2" })
  })
})

describe("export", () => {
  const generic: GenericResult = {
    page_type: "unknown",
    url: "https://www.linkedin.com/feed/",
    source_url: "https://www.linkedin.com/feed/",
    extracted_at: "x",
    raw_text: "t",
    warnings: []
  }
  const list = { name: "L", created_at: "a", updated_at: "b", items: [job(), generic] }

  it("JSON export round-trips", () => {
    expect(JSON.parse(listToJSON(list))).toEqual(list)
  })

  it("CSV: union of columns, quoting, no raw_text/warnings, BOM", () => {
    const csv = listToCSV(list)
    expect(csv.startsWith("\uFEFF")).toBe(true)
    const [head, row1, row2] = csv.slice(1).split("\r\n")
    expect(head).toBe(
      "page_type,url,source_url,extracted_at,job_id,title,company,location,workplace_type,employment_type,posted,applicants,description"
    )
    expect(row1).toContain('"Acme, Inc."')
    expect(csv).toContain('"Line 1\nSays ""hi"""')
    expect(csv).not.toContain("lots of text")
    expect(row2).toBe("unknown,https://www.linkedin.com/feed/,https://www.linkedin.com/feed/,x,,,,,,,,,")
  })

  it("CSV: arrays become JSON, formula-looking cells are neutralized", () => {
    const csv = listToCSV({
      name: "P",
      created_at: "",
      updated_at: "",
      items: [{ ...generic, page_type: "profile", headline: "=HYPERLINK(1)", skills: ["Go", "C++"] } as never]
    })
    expect(csv).toContain("'=HYPERLINK(1)")
    expect(csv).toContain('"[""Go"",""C++""]"')
  })
})
