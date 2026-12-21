// storage.local wrapper for lists. Local only (rule R1).
import { clear, type Lists, normalizeName, remove, type UpsertResult, upsert } from "./model"
import type { PageJSON } from "../types"

export interface Area {
  get(key: string): Promise<Record<string, unknown>>
  set(items: Record<string, unknown>): Promise<void>
}

const KEY = "lists"
const LAST = "lastList"

export function listStore(area: Area) {
  const read = async (): Promise<Lists> => ((await area.get(KEY))[KEY] as Lists | undefined) ?? {}
  const write = (lists: Lists) => area.set({ [KEY]: lists })
  const now = () => new Date().toISOString()

  return {
    getLists: read,
    async addToList(name: string, item: PageJSON): Promise<UpsertResult & { name: string }> {
      const n = normalizeName(name)
      if (!n) throw new Error("List name is empty.")
      const r = upsert(await read(), n, item, now())
      await area.set({ [KEY]: r.lists, [LAST]: n })
      return { ...r, name: n }
    },
    async clearList(name: string): Promise<void> {
      await write(clear(await read(), name, now()))
    },
    async deleteList(name: string): Promise<void> {
      await write(remove(await read(), name))
    },
    async lastList(): Promise<string | null> {
      return ((await area.get(LAST))[LAST] as string | undefined) ?? null
    }
  }
}
