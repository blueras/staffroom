import { db } from './db'
import { createRepository } from './repository'
import type { CalendarEvent, Lesson, Resource, SchoolClass, StoredFile, Task, TimetableSlot } from './types'

export const classesRepo = createRepository<SchoolClass>(db.classes)
export const timetableRepo = createRepository<TimetableSlot>(db.timetableSlots)
export const calendarRepo = createRepository<CalendarEvent>(db.calendarEvents)
export const lessonsRepo = createRepository<Lesson>(db.lessons)
export const resourcesRepo = createRepository<Resource>(db.resources)
export const filesRepo = createRepository<StoredFile>(db.files)
export const tasksRepo = createRepository<Task>(db.tasks)
