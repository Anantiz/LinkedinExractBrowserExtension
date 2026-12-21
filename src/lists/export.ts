import type { List } from "./model"

/** Fields left out of CSV (still in the JSON export). See SPEC.md §7. */
const CSV_SKIP = new Set(["raw_text", "warnings"])

export function listToJSON(list: List): string {
  return `${JSON.stringify(list, null, 2)}\n`
}

function cell(v: unknown): string {
  let s: string
  if (v === null || v === undefined) s = ""
  else if (typeof v === "string") s = v
  else if (typeof v === "number" || typeof v === "boolean") s = String(v)
  else s = JSON.stringify(v)
  // Spreadsheet formula injection guard (=, +, -, @ at the start).
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** One row per item; columns = union of top-level fields in first-seen order. */
export function listToCSV(list: List): string {
  const cols: string[] = []
  for (const item of list.items) {
    for (const k of Object.keys(item)) if (!CSV_SKIP.has(k) && !cols.includes(k)) cols.push(k)
  }
  const rows = [cols.map(cell).join(",")]
  for (const item of list.items) {
    const rec = item as unknown as Record<string, unknown>
    rows.push(cols.map(c => cell(rec[c])).join(","))
  }
  // BOM so spreadsheet apps read accents (FR) as UTF-8.
  return `\uFEFF${rows.join("\r\n")}\r\n`
}
