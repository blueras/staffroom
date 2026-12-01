import { DEFAULT_SETTINGS } from '../../data/settings'
import type { Settings } from '../../data/types'
import { daySchedule, readiness, type PlannerData } from './schedule'

const settings: Settings = {
  ...DEFAULT_SETTINGS,
  timetableMode: 'weekAB',
  weekAStartDate: '2026-11-02',
}

const data: PlannerData = {
  classes: [{ id: 'c10d', code: '10D', yearGroup: '10', subject: 'Computing', colour: 'blue' }],
  slots: [
    { id: 's1', week: 'A', day: 1, period: 1, start: '08:50', end: '09:50', classId: 'c10d', type: 'lesson' },
    { id: 's2', week: 'B', day: 1, period: 2, start: '09:50', end: '10:50', classId: 'c10d', type: 'lesson' },
    { id: 's3', week: 'both', day: 1, period: 3, start: '11:10', end: '12:10', type: 'duty' },
    { id: 's4', week: 'both', day: 1, period: 4, start: '12:10', end: '13:10', type: 'free' },
  ],
  events: [
    { id: 'e1', title: 'INSET day', start: '2026-11-16', end: '2026-11-16', source: 'ics', kind: 'inset' },
    { id: 'e2', title: 'Christmas holiday', start: '2026-12-21', end: '2027-01-01', source: 'ics', kind: 'holiday' },
    { id: 'e3', title: 'Reports due', start: '2026-11-09', end: '2026-11-09', source: 'manual', kind: 'deadline' },
  ],
  lessons: [
    {
      id: 'l1',
      classId: 'c10d',
      date: '2026-11-02',
      period: 1,
      title: 'Binary',
      specPointIds: [],
      resourceIds: [],
      status: 'ready',
    },
  ],
  tasks: [{ id: 't1', title: 'Print worksheets', due: '2026-11-02', done: false }],
  bankHolidays: [{ date: '2026-12-25', title: 'Christmas Day' }],
}

describe('daySchedule', () => {
  it('shows Week A lessons, duties and to-dos on a school day', () => {
    const day = daySchedule('2026-11-02', settings, data)
    expect(day.week).toBe('A')
    expect(day.items.map((i) => [i.period.label, i.schoolClass?.code ?? i.slot.type])).toEqual([
      ['P1', '10D'],
      ['P3', 'duty'],
    ])
    expect(readiness(day.items[0])).toBe('ready')
    expect(day.tasksDue.map((t) => t.title)).toEqual(['Print worksheets'])
  })

  it('switches to Week B the next week, with deadlines', () => {
    const day = daySchedule('2026-11-09', settings, data)
    expect(day.week).toBe('B')
    expect(day.items.map((i) => i.period.label)).toEqual(['P2', 'P3'])
    expect(readiness(day.items[0])).toBe('unplanned')
    expect(day.events.map((e) => e.title)).toEqual(['Reports due'])
  })

  it.each([
    ['2026-11-16', 'inset'],
    ['2026-12-22', 'holiday'],
    ['2026-12-25', 'bankHoliday'],
    ['2026-11-07', 'weekend'],
  ])('has no lessons on %s (%s)', (date, kind) => {
    const day = daySchedule(date, settings, data)
    expect(day.status.kind).toBe(kind)
    expect(day.items).toEqual([])
  })
})
