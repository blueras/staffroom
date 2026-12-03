/**
 * Data model (CLAUDE.md §6). No table may hold pupil-level data:
 * classes are codes only, and nothing here identifies a pupil.
 */

export type TimeOfDay = string // "HH:MM", 24-hour

export type BankHolidayRegion = 'england-and-wales' | 'scotland' | 'northern-ireland'
export type Phase = 'primary' | 'secondary' | 'sixth-form' | 'all-through' | 'other'
export type EmailProvider = 'outlook' | 'gmail'
export type TimetableMode = 'weekly' | 'weekAB'

export interface Settings {
  id: 'main'
  firstName: string
  role: string
  phase: Phase
  subjects: string[]
  workingHours: { start: TimeOfDay; end: TimeOfDay }
  stopWorkingTime: TimeOfDay
  morningBriefTime: TimeOfDay
  lessonLengthMinutes: number
  emailProvider: EmailProvider
  appThemeId: string
  defaultResourceThemeId: string
  timetableMode: TimetableMode
  weekAStartDate?: string // ISO date, e.g. "2026-09-07"
  /** If true, weeks with no school days (holidays) don't count towards the A/B rotation. */
  weekABSkipsHolidays: boolean
  /** What the school calls its two weeks, e.g. { A: '1', B: '2' } or { A: 'Blue', B: 'Gold' }. */
  weekLabels: { A: string; B: string }
  bankHolidayRegion: BankHolidayRegion
  /** Google Fonts the user added by name; fetched once, then cached for offline use. */
  extraGoogleFonts: string[]
  /** Lesson and break times. Period numbers match timetable slots. */
  periods: Period[]
  /** Spec files (public/data/specs) the user teaches from. */
  specIds: string[]
  /** True once the setup wizard has been finished or skipped. */
  setupComplete: boolean
  /** Today page layout: widget order and which are hidden. */
  todayWidgets: { id: string; hidden: boolean }[]
  /** Last app version whose "what's new" the user has seen. */
  lastSeenVersion: string
  updatedAt: string
}

export interface Period {
  period: number
  label: string
  start: TimeOfDay
  end: TimeOfDay
}

export interface SchoolClass {
  id: string
  code: string // e.g. "10D" — never pupil names
  yearGroup: string
  subject: string
  specId?: string
  resourceThemeId?: string
  colour: string
}

export interface TimetableSlot {
  id: string
  week: 'A' | 'B' | 'both'
  day: 1 | 2 | 3 | 4 | 5
  period: number
  start: TimeOfDay
  end: TimeOfDay
  classId?: string
  room?: string
  type: 'lesson' | 'duty' | 'meeting' | 'free'
}

export interface CalendarEvent {
  id: string
  title: string
  start: string // ISO date or date-time
  end: string
  source: 'ics' | 'manual' | 'bankHoliday'
  kind: 'term' | 'holiday' | 'inset' | 'deadline' | 'meeting' | 'other'
}

export interface Lesson {
  id: string
  classId: string
  date: string // ISO date
  period: number
  title: string
  specPointIds: string[]
  resourceIds: string[]
  status: 'planned' | 'ready' | 'taught'
  nextTimeNote?: string
}

export interface ImageCredit {
  fileId: string
  credit: string
  licence: string
  sourceUrl?: string
}

export interface Resource {
  id: string
  type: 'slides' | 'worksheet' | 'feedback' | 'emergency' | 'other'
  title: string
  tags: string[]
  classIds: string[]
  topic: string
  specPointIds: string[]
  themeId: string
  content: unknown
  sourceFileName?: string
  version: number
  createdAt: string
  updatedAt: string
  aiDraft: boolean
  imageCredits: ImageCredit[]
  favourite?: boolean
}

/** An earlier version of a resource, kept when it is changed or re-imported. */
export interface ResourceVersion {
  id: string
  resourceId: string
  version: number
  savedAt: string
  title: string
  content: unknown
}

/** An AI service the user has added. Stored on this device only: never synced or backed up. */
export interface AiProvider {
  id: string
  name: string
  baseUrl: string
  apiKey: string
  model: string
  enabled: boolean
  priority: number
  preset?: string
}

/** Large binaries (images, original files) live here, not inside resources. */
export interface StoredFile {
  id: string
  name: string
  mimeType: string
  blob: Blob
  createdAt: string
}

export interface Task {
  id: string
  title: string
  due?: string
  done: boolean
  linkedLessonId?: string
}

/** A font file the user uploaded (only fonts they are allowed to use). */
export interface UploadedFont {
  id: string
  family: string
  fileName: string
  blob: Blob
  createdAt: string
}
