import type { CalendarEvent, Settings } from '../../data/types'
import { addDays, daysBetween, mondayOf, weekday, type ISODate } from './dates'

export interface BankHoliday {
  date: ISODate
  title: string
}

export type DayKind = 'school' | 'weekend' | 'bankHoliday' | 'holiday' | 'inset'

export interface DayStatus {
  kind: DayKind
  label?: string
}

/** The date range (inclusive) an event covers. Timed events cover their start date. */
export function eventDays(e: CalendarEvent): { from: ISODate; to: ISODate } {
  const from = e.start.slice(0, 10)
  const to = (e.end || e.start).slice(0, 10)
  return { from, to: to < from ? from : to }
}

export function eventsOn(date: ISODate, events: CalendarEvent[]): CalendarEvent[] {
  return events.filter((e) => {
    const { from, to } = eventDays(e)
    return from <= date && date <= to
  })
}

/** Is this a day with lessons? Weekends, bank holidays, holidays and INSET days are not. */
export function dayStatus(date: ISODate, events: CalendarEvent[], bankHolidays: BankHoliday[]): DayStatus {
  if (weekday(date) > 5) return { kind: 'weekend' }
  const bank = bankHolidays.find((b) => b.date === date)
  if (bank) return { kind: 'bankHoliday', label: bank.title }
  const todays = eventsOn(date, events)
  const inset = todays.find((e) => e.kind === 'inset')
  if (inset) return { kind: 'inset', label: inset.title }
  const holiday = todays.find((e) => e.kind === 'holiday')
  if (holiday) return { kind: 'holiday', label: holiday.title }
  return { kind: 'school' }
}

export const isSchoolDay = (date: ISODate, events: CalendarEvent[], bankHolidays: BankHoliday[]) =>
  dayStatus(date, events, bankHolidays).kind === 'school'

/**
 * Week A or B for a date, or null for a weekly timetable.
 * Counting starts from the Monday of `weekAStartDate`. If `weekABSkipsHolidays` is on,
 * weeks with no school days at all (holidays) don't move the rotation on.
 */
export function weekLetter(
  date: ISODate,
  settings: Pick<Settings, 'timetableMode' | 'weekAStartDate' | 'weekABSkipsHolidays'>,
  events: CalendarEvent[] = [],
  bankHolidays: BankHoliday[] = [],
): 'A' | 'B' | null {
  if (settings.timetableMode !== 'weekAB') return null
  if (!settings.weekAStartDate) return 'A'
  const start = mondayOf(settings.weekAStartDate)
  const target = mondayOf(date)
  let weeks = Math.round(daysBetween(start, target) / 7)

  if (settings.weekABSkipsHolidays && weeks !== 0) {
    const step = weeks > 0 ? 1 : -1
    let counted = 0
    for (let w = 0; w !== weeks; w += step) {
      // Count the weeks we pass through (from the start week up to, not including, the target week).
      const monday = addDays(start, (w + (step < 0 ? -1 : 0)) * 7)
      const hasSchool = [0, 1, 2, 3, 4].some((i) => isSchoolDay(addDays(monday, i), events, bankHolidays))
      if (hasSchool) counted += step
    }
    weeks = counted
  }
  return ((weeks % 2) + 2) % 2 === 0 ? 'A' : 'B'
}

export interface GovUkBankHolidays {
  [region: string]: { division: string; events: { title: string; date: string }[] }
}

export function bankHolidaysFor(data: GovUkBankHolidays | undefined, region: string): BankHoliday[] {
  return (data?.[region]?.events ?? []).map((e) => ({ date: e.date, title: e.title }))
}

export const KIND_LABELS: Record<CalendarEvent['kind'], string> = {
  holiday: 'Holiday (no lessons)',
  inset: 'INSET day (no lessons)',
  term: 'Term date',
  deadline: 'Deadline',
  meeting: 'Meeting or event',
  other: 'Other',
}
