import { create } from 'zustand'
import { db } from '../../data/db'
import { newId } from '../../data/repository'
import type { CalendarEvent, Lesson, SchoolClass, Task, TimetableSlot } from '../../data/types'
import { useSettingsStore } from '../settings/settingsStore'
import { bankHolidaysFor, type BankHoliday, type GovUkBankHolidays } from './calendar'
import type { PlannerData } from './schedule'

type WithOptionalId<T extends { id: string }> = Omit<T, 'id'> & { id?: string }

interface PlannerState extends PlannerData {
  ready: boolean
  bankHolidayData?: GovUkBankHolidays
  bankHolidayStatus: 'loading' | 'ok' | 'missing'
  load: () => Promise<void>
  loadBankHolidays: () => Promise<void>
  saveClass: (c: WithOptionalId<SchoolClass>) => Promise<SchoolClass>
  deleteClass: (id: string) => Promise<void>
  saveSlot: (s: WithOptionalId<TimetableSlot>) => Promise<void>
  deleteSlot: (id: string) => Promise<void>
  saveLesson: (l: WithOptionalId<Lesson>) => Promise<Lesson>
  deleteLesson: (id: string) => Promise<void>
  saveTask: (t: WithOptionalId<Task>) => Promise<Task>
  deleteTask: (id: string) => Promise<void>
  saveEvent: (e: WithOptionalId<CalendarEvent>) => Promise<void>
  deleteEvent: (id: string) => Promise<void>
  importEvents: (events: Omit<CalendarEvent, 'id'>[], replaceImported: boolean) => Promise<number>
}

const upsert = <T extends { id: string }>(list: T[], item: T) => [...list.filter((x) => x.id !== item.id), item]
const withId = <T extends { id: string }>(x: WithOptionalId<T>) => ({ ...x, id: x.id ?? newId() }) as T

export const usePlannerStore = create<PlannerState>((set, get) => ({
  ready: false,
  classes: [],
  slots: [],
  events: [],
  lessons: [],
  tasks: [],
  bankHolidays: [],
  bankHolidayStatus: 'loading',

  async load() {
    const [classes, slots, events, lessons, tasks] = await Promise.all([
      db.classes.toArray(),
      db.timetableSlots.toArray(),
      db.calendarEvents.toArray(),
      db.lessons.toArray(),
      db.tasks.toArray(),
    ])
    set({ classes: classes.sort((a, b) => a.code.localeCompare(b.code)), slots, events, lessons, tasks, ready: true })
    void get().loadBankHolidays()
  },

  async loadBankHolidays() {
    try {
      // Served from our own site (refreshed weekly by the update robot) and cached for offline use.
      const res = await fetch(`${import.meta.env.BASE_URL}data/bank-holidays.json`)
      if (!res.ok) throw new Error(String(res.status))
      const data = (await res.json()) as GovUkBankHolidays
      const region = useSettingsStore.getState().settings.bankHolidayRegion
      set({ bankHolidayData: data, bankHolidays: bankHolidaysFor(data, region), bankHolidayStatus: 'ok' })
    } catch {
      set({ bankHolidayStatus: 'missing' })
    }
  },

  async saveClass(c) {
    const record = withId<SchoolClass>(c)
    await db.classes.put(record)
    set((s) => ({ classes: upsert(s.classes, record).sort((a, b) => a.code.localeCompare(b.code)) }))
    return record
  },
  async deleteClass(id) {
    const slotIds = get().slots.filter((s) => s.classId === id).map((s) => s.id)
    await db.transaction('rw', db.classes, db.timetableSlots, async () => {
      await db.classes.delete(id)
      await db.timetableSlots.bulkDelete(slotIds)
    })
    set((s) => ({ classes: s.classes.filter((c) => c.id !== id), slots: s.slots.filter((x) => !slotIds.includes(x.id)) }))
  },

  async saveSlot(slot) {
    const record = withId<TimetableSlot>(slot)
    await db.timetableSlots.put(record)
    set((s) => ({ slots: upsert(s.slots, record) }))
  },
  async deleteSlot(id) {
    await db.timetableSlots.delete(id)
    set((s) => ({ slots: s.slots.filter((x) => x.id !== id) }))
  },

  async saveLesson(l) {
    const record = withId<Lesson>(l)
    await db.lessons.put(record)
    set((s) => ({ lessons: upsert(s.lessons, record) }))
    return record
  },
  async deleteLesson(id) {
    await db.lessons.delete(id)
    set((s) => ({ lessons: s.lessons.filter((x) => x.id !== id) }))
  },

  async saveTask(t) {
    const record = withId<Task>(t)
    await db.tasks.put(record)
    set((s) => ({ tasks: upsert(s.tasks, record) }))
    return record
  },
  async deleteTask(id) {
    await db.tasks.delete(id)
    set((s) => ({ tasks: s.tasks.filter((x) => x.id !== id) }))
  },

  async saveEvent(e) {
    const record = withId<CalendarEvent>(e)
    await db.calendarEvents.put(record)
    set((s) => ({ events: upsert(s.events, record) }))
  },
  async deleteEvent(id) {
    await db.calendarEvents.delete(id)
    set((s) => ({ events: s.events.filter((x) => x.id !== id) }))
  },

  async importEvents(events, replaceImported) {
    const records = events.map((e) => ({ ...e, id: newId() }))
    const oldIds = replaceImported ? get().events.filter((e) => e.source === 'ics').map((e) => e.id) : []
    await db.transaction('rw', db.calendarEvents, async () => {
      await db.calendarEvents.bulkDelete(oldIds)
      await db.calendarEvents.bulkPut(records)
    })
    set((s) => ({ events: [...s.events.filter((e) => !oldIds.includes(e.id)), ...records] }))
    return records.length
  },
}))

/** Recompute bank holidays when the region setting changes. */
useSettingsStore.subscribe((state, prev) => {
  if (state.settings.bankHolidayRegion !== prev.settings.bankHolidayRegion) {
    const data = usePlannerStore.getState().bankHolidayData
    usePlannerStore.setState({ bankHolidays: bankHolidaysFor(data, state.settings.bankHolidayRegion) as BankHoliday[] })
  }
})
