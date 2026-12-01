import type { Table } from 'dexie'

export interface Repository<T extends { id: string }> {
  list(): Promise<T[]>
  get(id: string): Promise<T | undefined>
  /** Adds a new record (an id is created if missing) or replaces an existing one. */
  save(item: Omit<T, 'id'> & { id?: string }): Promise<T>
  remove(id: string): Promise<void>
}

export function newId(): string {
  return crypto.randomUUID()
}

/** A small, typed wrapper around a Dexie table so features never touch Dexie directly. */
export function createRepository<T extends { id: string }>(table: Table<T, string>): Repository<T> {
  return {
    list: () => table.toArray(),
    get: (id) => table.get(id),
    async save(item) {
      const record = { ...item, id: item.id ?? newId() } as T
      await table.put(record)
      return record
    },
    remove: (id) => table.delete(id),
  }
}
