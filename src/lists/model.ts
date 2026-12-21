// Pure list operations. Storage is in storage.ts.
import type { PageJSON } from "../types"

export interface List {
  name: string
  created_at: string
  updated_at: string
  items: PageJSON[]
}

export type Lists = Record<string, List>

export interface UpsertResult {
  lists: Lists
  /** true when an item with the same url was replaced */
  updated: boolean
  count: number
}

/** Add `item` to list `name` (created if missing). Same `url` replaces in place. */
export function upsert(lists: Lists, name: string, item: PageJSON, now: string): UpsertResult {
  const prev = lists[name]
  const items = prev ? [...prev.items] : []
  const i = items.findIndex(x => x.url === item.url)
  if (i >= 0) items[i] = item
  else items.push(item)
  const list: List = { name, created_at: prev?.created_at ?? now, updated_at: now, items }
  return { lists: { ...lists, [name]: list }, updated: i >= 0, count: items.length }
}

export function clear(lists: Lists, name: string, now: string): Lists {
  const l = lists[name]
  return l ? { ...lists, [name]: { ...l, items: [], updated_at: now } } : lists
}

export function remove(lists: Lists, name: string): Lists {
  const { [name]: _gone, ...rest } = lists
  return rest
}

export function normalizeName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, 80)
}
