import Dexie, { type Table } from 'dexie'
import type {
  CalendarEvent,
  Lesson,
  Resource,
  SchoolClass,
  Settings,
  StoredFile,
  Task,
  TimetableSlot,
  UploadedFont,
  ResourceVersion,
  AiProvider,
} from './types'
import type { Theme } from '../features/themes/types'
import type { Spec } from '../features/specs/types'
import type { Assessment, ClassResult, Scheme } from '../features/assess/types'

/**
 * The on-device database (IndexedDB via Dexie).
 * When the schema changes, add a new `this.version(n)` block below — never edit an old one.
 * Indexes listed here are only the fields we search or sort by; all other fields are still stored.
 */
export class StaffroomDB extends Dexie {
  settings!: Table<Settings, string>
  classes!: Table<SchoolClass, string>
  timetableSlots!: Table<TimetableSlot, string>
  calendarEvents!: Table<CalendarEvent, string>
  lessons!: Table<Lesson, string>
  resources!: Table<Resource, string>
  files!: Table<StoredFile, string>
  tasks!: Table<Task, string>
  themes!: Table<Theme, string>
  fonts!: Table<UploadedFont, string>
  /** Device-only values (backup folder, last backup time). Never backed up. */
  meta!: Table<{ key: string; value: unknown }, string>
  resourceVersions!: Table<ResourceVersion, string>
  /** Device-only: AI services and their keys. Never backed up. */
  aiProviders!: Table<AiProvider, string>
  /** Device-only: cached AI answers by task + input hash. */
  aiCache!: Table<{ key: string; value: unknown; createdAt: string }, string>
  /** Specifications the user added from official documents (bundled ones are read from the site). */
  specs!: Table<Spec, string>
  /** Tests and their question-to-spec-point maps. */
  assessments!: Table<Assessment, string>
  /** Class-level results only: averages per question. Never pupil-level. */
  classResults!: Table<ClassResult, string>
  schemes!: Table<Scheme, string>

  constructor(name = 'staffroom') {
    super(name)
    this.version(1).stores({
      settings: 'id',
      classes: 'id, code',
      timetableSlots: 'id, [week+day], classId',
      calendarEvents: 'id, start, kind, source',
      lessons: 'id, classId, date, [date+period], status',
      resources: 'id, type, title, *tags, *classIds, topic, updatedAt',
      files: 'id',
      tasks: 'id, due, done, linkedLessonId',
    })
    // v2 (M2): the user's own themes and uploaded font files.
    this.version(2).stores({
      themes: 'id, name, updatedAt',
      fonts: 'id, family',
    })
    // v3 (M3): device-only values such as the backup folder handle.
    this.version(3).stores({
      meta: 'key',
    })
    // v4 (M7–M8): resource history, AI services (device-only) and the AI answer cache.
    this.version(4).stores({
      resourceVersions: 'id, resourceId',
      aiProviders: 'id, priority',
      aiCache: 'key',
    })
    // v5: specifications the user adds in the app (copied from official exam board documents).
    this.version(5).stores({
      specs: 'id, board, code',
    })
    // v6: assessments (question maps), class-level results and schemes of work.
    this.version(6).stores({
      assessments: 'id, specId, updatedAt',
      classResults: 'id, assessmentId, classId, date',
      schemes: 'id, classId, specId',
    })
  }
}

export const db = new StaffroomDB()
