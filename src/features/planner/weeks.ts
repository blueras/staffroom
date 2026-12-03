import type { CalendarEvent, Settings } from '../../data/types'
import { weekLetter, type BankHoliday } from './calendar'
import { addDays, mondayOf, type ISODate } from './dates'

export type WeekKey = 'A' | 'B'

export const WEEK_NAME_PRESETS: { id: string; label: string; names: { A: string; B: string } }[] = [
  { id: '12', label: 'Week 1 and Week 2', names: { A: '1', B: '2' } },
  { id: 'AB', label: 'Week A and Week B', names: { A: 'A', B: 'B' } },
]

/** "Week 1", "Week A", or the school's own name ("Blue week" stays as it is). */
export function weekName(key: WeekKey, labels: Settings['weekLabels'] | undefined): string {
  const l = (labels?.[key] ?? key).trim() || key
  return /\bweek\b/i.test(l) ? l : `Week ${l}`
}

/**
 * Works out the reference date from "this week is Week X", so nobody has to know
 * which date started Week A. Respects the "holiday weeks don't count" option.
 */
export function referenceFor(
  thisWeekIs: WeekKey,
  today: ISODate,
  settings: Pick<Settings, 'weekABSkipsHolidays'>,
  events: CalendarEvent[] = [],
  bankHolidays: BankHoliday[] = [],
): ISODate {
  const monday = mondayOf(today)
  for (let back = 0; back <= 8; back++) {
    const candidate = addDays(monday, -7 * back)
    const letter = weekLetter(today, { timetableMode: 'weekAB', weekAStartDate: candidate, weekABSkipsHolidays: settings.weekABSkipsHolidays }, events, bankHolidays)
    if (letter === thisWeekIs) return candidate
  }
  return thisWeekIs === 'A' ? monday : addDays(monday, -7)
}
