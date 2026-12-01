import type { CalendarEvent } from '../../data/types'
import { dayStatus, weekLetter } from './calendar'
import { addDays, mondayOf, weekday } from './dates'

const ev = (start: string, end: string, kind: CalendarEvent['kind'], title: string = kind): CalendarEvent => ({
  id: `${start}-${kind}`,
  title,
  start,
  end,
  source: 'manual',
  kind,
})

describe('dates', () => {
  it('finds Mondays and weekdays', () => {
    expect(weekday('2026-12-07')).toBe(1)
    expect(weekday('2026-12-13')).toBe(7)
    expect(mondayOf('2026-12-10')).toBe('2026-12-07')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})

describe('dayStatus', () => {
  const events = [ev('2026-10-26', '2026-10-30', 'holiday', 'October half term'), ev('2026-11-02', '2026-11-02', 'inset', 'INSET day')]
  const bank = [{ date: '2026-12-25', title: 'Christmas Day' }]

  it('knows weekends, bank holidays, holidays and INSET days', () => {
    expect(dayStatus('2026-12-12', events, bank).kind).toBe('weekend')
    expect(dayStatus('2026-12-25', events, bank)).toEqual({ kind: 'bankHoliday', label: 'Christmas Day' })
    expect(dayStatus('2026-10-28', events, bank)).toEqual({ kind: 'holiday', label: 'October half term' })
    expect(dayStatus('2026-11-02', events, bank)).toEqual({ kind: 'inset', label: 'INSET day' })
    expect(dayStatus('2026-11-03', events, bank).kind).toBe('school')
  })
})

describe('weekLetter', () => {
  const base = { timetableMode: 'weekAB' as const, weekAStartDate: '2026-09-07', weekABSkipsHolidays: false }

  it('is null for a weekly timetable', () => {
    expect(weekLetter('2026-09-08', { ...base, timetableMode: 'weekly' })).toBeNull()
  })

  it('alternates every week from the Week A date', () => {
    expect(weekLetter('2026-09-09', base)).toBe('A')
    expect(weekLetter('2026-09-14', base)).toBe('B')
    expect(weekLetter('2026-09-18', base)).toBe('B')
    expect(weekLetter('2026-09-25', base)).toBe('A')
    expect(weekLetter('2026-09-21', base)).toBe('A')
    expect(weekLetter('2026-08-31', base)).toBe('B')
  })

  it('can pause the rotation over holiday weeks', () => {
    const settings = { ...base, weekABSkipsHolidays: true }
    const halfTerm = [ev('2026-09-14', '2026-09-18', 'holiday')]
    // 7 Sep = A, 14 Sep = holiday (doesn't count), so 21 Sep is B rather than A.
    expect(weekLetter('2026-09-21', settings, halfTerm)).toBe('B')
    expect(weekLetter('2026-09-21', base, halfTerm)).toBe('A')
    // And counting backwards works too: 31 Aug is a holiday week, so 24 Aug is B, not A.
    const summer = [ev('2026-08-31', '2026-09-04', 'holiday')]
    expect(weekLetter('2026-08-24', settings, summer)).toBe('B')
    expect(weekLetter('2026-08-24', base, summer)).toBe('A')
  })
})
