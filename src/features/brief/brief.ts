import type { Settings } from '../../data/types'
import { addDays, minutesOf, toISODate, type ISODate } from '../planner/dates'
import { daySchedule, readiness, type DaySchedule, type PlannerData, type ScheduleItem } from '../planner/schedule'

export type BriefKind = 'morning' | 'wrapUp'

export interface MorningBrief {
  day: DaySchedule
  lessons: ScheduleItem[]
  duties: ScheduleItem[]
  notReady: ScheduleItem[]
  deadlines: { date: ISODate; title: string }[]
}

export function morningBrief(date: ISODate, settings: Settings, data: PlannerData): MorningBrief {
  const day = daySchedule(date, settings, data)
  const lessons = day.items.filter((i) => i.slot.type === 'lesson')
  const end = addDays(date, 3)
  const deadlines = [
    ...data.events
      .filter((e) => e.kind === 'deadline')
      .filter((e) => e.start.slice(0, 10) >= date && e.start.slice(0, 10) <= end)
      .map((e) => ({ date: e.start.slice(0, 10), title: e.title })),
    ...data.tasks.filter((t) => !t.done && t.due && t.due >= date && t.due <= end).map((t) => ({ date: t.due!, title: t.title })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  return {
    day,
    lessons,
    duties: day.items.filter((i) => i.slot.type !== 'lesson'),
    notReady: lessons.filter((i) => ['unplanned', 'planned'].includes(readiness(i))),
    deadlines,
  }
}

/** The next day with lessons (skipping weekends, holidays and INSET), within 3 weeks. */
export function nextSchoolDay(date: ISODate, settings: Settings, data: PlannerData): DaySchedule | null {
  for (let i = 1; i <= 21; i++) {
    const d = daySchedule(addDays(date, i), settings, data)
    if (d.status.kind === 'school') return d
  }
  return null
}

const nowMinutes = (now: Date) => now.getHours() * 60 + now.getMinutes()

/**
 * Should the card show on Today? Morning: the first time the app opens on a school day (until dismissed).
 * Wrap-up: from the "stop working" time on a school day (until dismissed). Never on non-school days.
 */
export function shouldShowCard(kind: BriefKind, now: Date, settings: Settings, data: PlannerData, dismissedOn?: string): boolean {
  const date = toISODate(now)
  if (dismissedOn === date) return false
  if (daySchedule(date, settings, data).status.kind !== 'school') return false
  return kind === 'morning' ? true : nowMinutes(now) >= minutesOf(settings.stopWorkingTime)
}

/** A notification is due in the half hour after its time, once per school day. */
export const NOTIFY_WINDOW_MIN = 30

export function notificationDue(kind: BriefKind, now: Date, settings: Settings, data: PlannerData, notifiedOn?: string): boolean {
  const date = toISODate(now)
  if (notifiedOn === date) return false
  if (daySchedule(date, settings, data).status.kind !== 'school') return false
  const at = minutesOf(kind === 'morning' ? settings.morningBriefTime : settings.stopWorkingTime)
  const m = nowMinutes(now)
  return m >= at && m < at + NOTIFY_WINDOW_MIN
}

export function briefNotificationText(kind: BriefKind, now: Date, settings: Settings, data: PlannerData): { title: string; body: string } {
  const date = toISODate(now)
  if (kind === 'morning') {
    const b = morningBrief(date, settings, data)
    const parts = [`${b.lessons.length} lesson${b.lessons.length === 1 ? '' : 's'}`]
    if (b.duties.length) parts.push(`${b.duties.length} dut${b.duties.length === 1 ? 'y' : 'ies'}`)
    if (b.notReady.length) parts.push(`${b.notReady.length} not ready`)
    if (b.deadlines.length) parts.push(`${b.deadlines.length} deadline${b.deadlines.length === 1 ? '' : 's'} soon`)
    return { title: 'Good morning: your day', body: parts.join(', ') }
  }
  const next = nextSchoolDay(date, settings, data)
  const missing = next ? next.items.filter((i) => i.slot.type === 'lesson' && readiness(i) !== 'ready').length : 0
  return {
    title: `It’s ${settings.stopWorkingTime}: time to stop`,
    body: next ? (missing ? `${missing} lesson${missing === 1 ? '' : 's'} for next time still ${missing === 1 ? 'needs' : 'need'} planning.` : 'Everything for next time is ready.') : 'No lessons coming up.',
  }
}
