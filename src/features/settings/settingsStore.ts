import { create } from 'zustand'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type SettingsInput } from '../../data/settings'
import type { Settings } from '../../data/types'

interface SettingsState {
  settings: Settings
  status: 'loading' | 'ready' | 'error'
  load: () => Promise<void>
  save: (input: SettingsInput) => Promise<void>
  /** Changes just some settings, keeping the rest. */
  update: (changes: Partial<SettingsInput>) => Promise<void>
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  status: 'loading',
  async load() {
    try {
      set({ settings: await loadSettings(db), status: 'ready' })
    } catch {
      set({ status: 'error' })
    }
  },
  async save(input) {
    set({ settings: await saveSettings(db, input) })
  },
  async update(changes) {
    // Apply straight away (so quick successive changes build on each other), then save.
    const next = { ...get().settings, ...changes }
    set({ settings: next })
    const { id: _id, updatedAt: _updatedAt, ...input } = next
    const saved = await saveSettings(db, input)
    set({ settings: { ...get().settings, updatedAt: saved.updatedAt } })
  },
}))
