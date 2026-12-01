import type { StaffroomDB } from './db'
import type { Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  firstName: '',
  role: '',
  phase: 'secondary',
  subjects: [],
  workingHours: { start: '08:00', end: '16:30' },
  stopWorkingTime: '17:30',
  morningBriefTime: '07:30',
  lessonLengthMinutes: 60,
  emailProvider: 'outlook',
  appThemeId: 'plum-olive',
  defaultResourceThemeId: 'plum-olive',
  timetableMode: 'weekly',
  bankHolidayRegion: 'england-and-wales',
  extraGoogleFonts: [],
  updatedAt: '',
}

export type SettingsInput = Omit<Settings, 'id' | 'updatedAt'>

/** Reads settings, filling any missing fields with defaults (so new fields work on old data). */
export async function loadSettings(database: StaffroomDB): Promise<Settings> {
  const stored = await database.settings.get('main')
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    workingHours: { ...DEFAULT_SETTINGS.workingHours, ...stored?.workingHours },
  }
}

export async function saveSettings(database: StaffroomDB, input: SettingsInput): Promise<Settings> {
  const record: Settings = { ...input, id: 'main', updatedAt: new Date().toISOString() }
  await database.settings.put(record)
  return record
}
