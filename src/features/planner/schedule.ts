import type { CalendarEvent, Lesson, Period, SchoolClass, Settings, Task, TimetableSlot } from '../../data/types'
import { dayStatus, eventsOn, weekLetter, type BankHoliday, type DayStatus } from './calendar'
import { weekday, type ISODate } from './dates'

export interface PlannerData {
  classes: SchoolClass[]
  slots: TimetableSlot[]
  events: CalendarEvent[]
  lessons: Lesson[]
  tasks: Task[]
  bankHolidays: BankHoliday[]
}

export interface ScheduleItem {
  period: Period
  slot: TimetableSlot
  schoolClass?: SchoolClass
  lesson?: Lesson
}

export interface DaySchedule {
  date: ISODate
  status: DayStatus
  week: 'A' | 'B' | null
  /** Timetabled periods for this day (empty on non-school days). */
  items: ScheduleItem[]
  events: CalendarEvent[]
  tasksDue: Task[]
}

export function slotsFor(
  slots: TimetableSlot[],
  week: 'A' | 'B' | null,
  day: number,
): TimetableSlot[] {
  return slots.filter((s) => s.day === day && (s.week === 'both' || week === null || s.week === week))
}

export function daySchedule(date: ISODate, settings: Settings, data: PlannerData): DaySchedule {
  const status = dayStatus(date, data.events, data.bankHolidays)
  const week = weekLetter(date, settings, data.events, data.bankHolidays)
  const items: ScheduleItem[] = []
  if (status.kind === 'school') {
    const daySlots = slotsFor(data.slots, week, weekday(date))
    for (const period of [...settings.periods].sort((a, b) => a.start.localeCompare(b.start))) {
      const slot = daySlots.find((s) => s.period === period.period)
      if (!slot || slot.type === 'free') continue
      const schoolClass = slot.classId ? data.classes.find((c) => c.id === slot.classId) : undefined
      const lesson = data.lessons.find((l) => l.date === date && l.period === period.period)
      items.push({ period, slot, schoolClass, lesson })
    }
  }
  return {
    date,
    status,
    week,
    items,
    events: eventsOn(date, data.events).filter((e) => e.kind !== 'holiday' && e.kind !== 'inset'),
    tasksDue: data.tasks.filter((t) => t.due === date),
  }
}

export type LessonReadiness = 'ready' | 'planned' | 'unplanned' | 'taught'

export function readiness(item: ScheduleItem): LessonReadiness {
  if (!item.lesson) return 'unplanned'
  return item.lesson.status === 'taught' ? 'taught' : item.lesson.status === 'ready' ? 'ready' : 'planned'
}

/** Status text always pairs a symbol and a word (never colour alone). */
export const READINESS_LABEL: Record<LessonReadiness, string> = {
  ready: '✓ Ready',
  planned: '○ Planned',
  unplanned: '! Not planned',
  taught: '✓ Taught',
}
