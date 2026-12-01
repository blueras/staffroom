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
    const { id: _id, updatedAt: _updatedAt, ...current } = get().settings
    set({ settings: await saveSettings(db, { ...current, ...changes }) })
  },
}))
