import { create } from 'zustand'
import { db } from '../data/db'
import type { AiProvider } from '../data/types'
import { usePlannerStore } from '../features/planner/plannerStore'
import { useSettingsStore } from '../features/settings/settingsStore'
import { generate, type Draft, type GenerateDeps, type GenerateRequest } from './generate'
import { isUsable } from './providers'

interface AiState {
  providers: AiProvider[]
  load: () => Promise<void>
  save: (p: AiProvider) => Promise<void>
  remove: (id: string) => Promise<void>
  removeAllKeys: () => Promise<void>
  move: (id: string, by: -1 | 1) => Promise<void>
}

export const useAiStore = create<AiState>((set, get) => ({
  providers: [],
  async load() {
    set({ providers: (await db.aiProviders.toArray()).sort((a, b) => a.priority - b.priority) })
  },
  async save(p) {
    await db.aiProviders.put(p)
    set((s) => ({ providers: [...s.providers.filter((x) => x.id !== p.id), p].sort((a, b) => a.priority - b.priority) }))
  },
  async remove(id) {
    await db.aiProviders.delete(id)
    set((s) => ({ providers: s.providers.filter((x) => x.id !== id) }))
  },
  async removeAllKeys() {
    const cleared = get().providers.map((p) => ({ ...p, apiKey: '' }))
    await db.aiProviders.bulkPut(cleared)
    await db.aiCache.clear()
    set({ providers: cleared })
  },
  async move(id, by) {
    const list = [...get().providers]
    const i = list.findIndex((p) => p.id === id)
    const j = i + by
    if (i < 0 || j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    const renumbered = list.map((p, n) => ({ ...p, priority: n + 1 }))
    await db.aiProviders.bulkPut(renumbered)
    set({ providers: renumbered })
  },
}))

export const hasUsableAi = (providers: AiProvider[]) => providers.some(isUsable)

const liveDeps: GenerateDeps = {
  fetch: (...args) => fetch(...args),
  providers: async () => (await db.aiProviders.toArray()),
  context: () => ({
    classCodes: usePlannerStore.getState().classes.map((c) => c.code),
    personalWords: [useSettingsStore.getState().settings.firstName],
  }),
  timeoutMs: 30_000,
  online: () => typeof navigator === 'undefined' || navigator.onLine !== false,
}

/** The one way features ask AI for a draft. */
export function askAi<T>(req: GenerateRequest, deps: Partial<GenerateDeps> = {}): Promise<Draft<T>> {
  return generate<T>(req, { ...liveDeps, ...deps })
}
