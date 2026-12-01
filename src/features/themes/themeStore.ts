import { create } from 'zustand'
import { db } from '../../data/db'
import { newId } from '../../data/repository'
import {
  familyFromFileName,
  isValidFontName,
  loadGoogleFont,
  normaliseFontName,
  registerFontFile,
  unloadGoogleFont,
} from '../../platform/fonts'
import { useSettingsStore } from '../settings/settingsStore'
import { BUNDLED_FONTS, type FontInfo } from './fonts'
import { DEFAULT_THEME, PRESETS } from './presets'
import type { Theme } from './types'

interface ThemeState {
  customThemes: Theme[]
  /** Fonts added by the user (Google Fonts by name, or uploaded files). */
  extraFonts: FontInfo[]
  /** Unsaved edits shown live across the app while the user is customising. */
  preview: Theme | null
  load: () => Promise<void>
  setPreview: (theme: Theme | null) => void
  saveCustomTheme: (theme: Theme) => Promise<Theme>
  deleteCustomTheme: (id: string) => Promise<void>
  addGoogleFont: (name: string) => Promise<{ ok: true; name: string } | { ok: false; message: string }>
  addFontFile: (file: File) => Promise<{ ok: true; name: string } | { ok: false; message: string }>
  removeFont: (name: string) => Promise<void>
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  customThemes: [],
  extraFonts: [],
  preview: null,

  async load() {
    const [customThemes, uploaded] = await Promise.all([db.themes.toArray(), db.fonts.toArray()])
    const googleNames = useSettingsStore.getState().settings.extraGoogleFonts ?? []
    const extraFonts: FontInfo[] = [
      ...googleNames.map((name) => ({ name, family: name, category: 'sans' as const, source: 'google' as const })),
      ...uploaded.map((f) => ({ name: f.family, family: f.family, category: 'sans' as const, source: 'uploaded' as const })),
    ]
    set({ customThemes: customThemes.sort((a, b) => a.name.localeCompare(b.name)), extraFonts })
    // Fonts load in the background; text shows in a fallback font until they arrive.
    void Promise.all([
      ...googleNames.map((n) => loadGoogleFont(n)),
      ...uploaded.map((f) => registerFontFile(f.family, f.blob)),
    ])
  },

  setPreview: (preview) => set({ preview }),

  async saveCustomTheme(theme) {
    const record: Theme = { ...theme, custom: true, updatedAt: new Date().toISOString() }
    await db.themes.put(record)
    set((s) => ({
      customThemes: [...s.customThemes.filter((t) => t.id !== record.id), record].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    }))
    return record
  },

  async deleteCustomTheme(id) {
    await db.themes.delete(id)
    set((s) => ({ customThemes: s.customThemes.filter((t) => t.id !== id) }))
    const settings = useSettingsStore.getState()
    const changes: { appThemeId?: string; defaultResourceThemeId?: string } = {}
    if (settings.settings.appThemeId === id) changes.appThemeId = DEFAULT_THEME.id
    if (settings.settings.defaultResourceThemeId === id) changes.defaultResourceThemeId = DEFAULT_THEME.id
    if (Object.keys(changes).length) await settings.update(changes)
  },

  async addGoogleFont(input) {
    const name = normaliseFontName(input)
    if (!isValidFontName(name)) {
      return { ok: false, message: 'Font names can only use letters, numbers and spaces.' }
    }
    if ([...BUNDLED_FONTS, ...get().extraFonts].some((f) => f.name.toLowerCase() === name.toLowerCase())) {
      return { ok: false, message: `${name} is already in your list.` }
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, message: 'Adding a Google font needs internet the first time. Try again when you’re online.' }
    }
    if (!(await loadGoogleFont(name))) {
      return {
        ok: false,
        message: `Couldn’t find “${name}” on Google Fonts. Check the spelling on fonts.google.com and try again.`,
      }
    }
    const settings = useSettingsStore.getState()
    await settings.update({ extraGoogleFonts: [...(settings.settings.extraGoogleFonts ?? []), name] })
    set((s) => ({ extraFonts: [...s.extraFonts, { name, family: name, category: 'sans', source: 'google' }] }))
    return { ok: true, name }
  },

  async addFontFile(file) {
    if (!/\.(woff2?|ttf|otf)$/i.test(file.name)) {
      return { ok: false, message: 'Please choose a font file ending in .woff2, .woff, .ttf or .otf.' }
    }
    if (file.size > 5 * 1024 * 1024) {
      return { ok: false, message: 'That font file is over 5 MB. Please choose a smaller one.' }
    }
    let family = familyFromFileName(file.name)
    const taken = new Set([...BUNDLED_FONTS, ...get().extraFonts].map((f) => f.name.toLowerCase()))
    for (let n = 2; taken.has(family.toLowerCase()); n++) family = `${familyFromFileName(file.name)} ${n}`
    if (!(await registerFontFile(family, file))) {
      return { ok: false, message: 'That file couldn’t be read as a font. It may be damaged.' }
    }
    await db.fonts.put({ id: newId(), family, fileName: file.name, blob: file, createdAt: new Date().toISOString() })
    set((s) => ({ extraFonts: [...s.extraFonts, { name: family, family, category: 'sans', source: 'uploaded' }] }))
    return { ok: true, name: family }
  },

  async removeFont(name) {
    const font = get().extraFonts.find((f) => f.name === name)
    if (!font) return
    if (font.source === 'google') {
      unloadGoogleFont(name)
      const settings = useSettingsStore.getState()
      await settings.update({ extraGoogleFonts: settings.settings.extraGoogleFonts.filter((n) => n !== name) })
    } else {
      await db.fonts.where('family').equals(name).delete()
    }
    set((s) => ({ extraFonts: s.extraFonts.filter((f) => f.name !== name) }))
  },
}))

export function allThemes(customThemes: Theme[]): Theme[] {
  return [...PRESETS, ...customThemes]
}

export function findTheme(id: string | undefined, customThemes: Theme[]): Theme {
  return allThemes(customThemes).find((t) => t.id === id) ?? DEFAULT_THEME
}

/** The theme the app should show right now (live preview wins while editing). */
export function useActiveTheme(): Theme {
  const preview = useThemeStore((s) => s.preview)
  const customThemes = useThemeStore((s) => s.customThemes)
  const appThemeId = useSettingsStore((s) => s.settings.appThemeId)
  return preview ?? findTheme(appThemeId, customThemes)
}

/** The theme for a resource: its own, else its class's, else the default resource theme. */
export function resourceTheme(themeId: string | undefined, classThemeId: string | undefined, defaultId: string, customThemes: Theme[]): Theme {
  const all = allThemes(customThemes)
  return all.find((t) => t.id === themeId) ?? all.find((t) => t.id === classThemeId) ?? findTheme(defaultId, customThemes)
}
