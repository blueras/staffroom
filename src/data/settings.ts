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
  weekABSkipsHolidays: false,
  weekLabels: { A: 'A', B: 'B' },
  bankHolidayRegion: 'england-and-wales',
  extraGoogleFonts: [],
  periods: [
    { period: 1, label: 'P1', start: '08:50', end: '09:50' },
    { period: 2, label: 'P2', start: '09:50', end: '10:50' },
    { period: 3, label: 'P3', start: '11:10', end: '12:10' },
    { period: 4, label: 'P4', start: '12:10', end: '13:10' },
    { period: 5, label: 'P5', start: '13:50', end: '14:50' },
  ],
  specIds: [],
  setupComplete: false,
  todayWidgets: [],
  lastSeenVersion: '',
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
    weekLabels: { ...DEFAULT_SETTINGS.weekLabels, ...stored?.weekLabels },
  }
}

export async function saveSettings(database: StaffroomDB, input: SettingsInput): Promise<Settings> {
  const record: Settings = { ...input, id: 'main', updatedAt: new Date().toISOString() }
  await database.settings.put(record)
  return record
}
