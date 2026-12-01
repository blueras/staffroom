import { DEFAULT_SETTINGS } from '../../data/settings'
import type { PlannerData } from '../planner/schedule'
import { briefNotificationText, morningBrief, nextSchoolDay, notificationDue, shouldShowCard } from './brief'

const settings = { ...DEFAULT_SETTINGS, morningBriefTime: '07:30', stopWorkingTime: '17:30' }
const data: PlannerData = {
  classes: [{ id: 'c', code: '9A', yearGroup: '9', subject: 'ICT', colour: 'blue' }],
  slots: [
    { id: 's1', week: 'both', day: 1, period: 1, start: '08:50', end: '09:50', classId: 'c', type: 'lesson' },
    { id: 's2', week: 'both', day: 2, period: 2, start: '09:50', end: '10:50', classId: 'c', type: 'lesson' },
    { id: 's3', week: 'both', day: 1, period: 3, start: '11:10', end: '12:10', type: 'duty' },
  ],
  events: [
    { id: 'h', title: 'Half term', start: '2026-10-26', end: '2026-10-30', source: 'ics', kind: 'holiday' },
    { id: 'd', title: 'Reports due', start: '2026-11-04', end: '2026-11-04', source: 'manual', kind: 'deadline' },
  ],
  lessons: [],
  tasks: [{ id: 't', title: 'Book room', due: '2026-11-03', done: false }],
  bankHolidays: [],
}
const at = (iso: string) => new Date(iso)

describe('morning brief', () => {
  it('lists lessons, duties, what isn’t ready and deadlines in the next 3 days', () => {
    const b = morningBrief('2026-11-02', settings, data)
    expect(b.lessons).toHaveLength(1)
    expect(b.duties).toHaveLength(1)
    expect(b.notReady).toHaveLength(1)
    expect(b.deadlines.map((d) => d.title)).toEqual(['Book room', 'Reports due'])
    expect(briefNotificationText('morning', at('2026-11-02T07:30:00'), settings, data).body).toBe('1 lesson, 1 duty, 1 not ready, 2 deadlines soon')
  })

  it('shows on school days only, until dismissed', () => {
    expect(shouldShowCard('morning', at('2026-11-02T07:00:00'), settings, data)).toBe(true)
    expect(shouldShowCard('morning', at('2026-11-02T07:00:00'), settings, data, '2026-11-02')).toBe(false)
    expect(shouldShowCard('morning', at('2026-11-07T09:00:00'), settings, data)).toBe(false) // Saturday
    expect(shouldShowCard('morning', at('2026-10-27T09:00:00'), settings, data)).toBe(false) // half term
  })

  it('notifies at the set time, once, and never in holidays', () => {
    expect(notificationDue('morning', at('2026-11-02T07:29:00'), settings, data)).toBe(false)
    expect(notificationDue('morning', at('2026-11-02T07:30:00'), settings, data)).toBe(true)
    expect(notificationDue('morning', at('2026-11-02T07:45:00'), settings, data, '2026-11-02')).toBe(false)
    expect(notificationDue('morning', at('2026-11-02T09:00:00'), settings, data)).toBe(false)
    expect(notificationDue('morning', at('2026-10-27T07:30:00'), settings, data)).toBe(false)
  })
})

describe('end-of-day wrap-up', () => {
  it('appears from the stop-working time on school days', () => {
    expect(shouldShowCard('wrapUp', at('2026-11-02T17:00:00'), settings, data)).toBe(false)
    expect(shouldShowCard('wrapUp', at('2026-11-02T17:30:00'), settings, data)).toBe(true)
    expect(shouldShowCard('wrapUp', at('2026-10-28T18:00:00'), settings, data)).toBe(false)
    expect(notificationDue('wrapUp', at('2026-11-02T17:31:00'), settings, data)).toBe(true)
  })

  it('looks ahead to the next school day, skipping weekends and holidays', () => {
    expect(nextSchoolDay('2026-11-06', settings, data)?.date).toBe('2026-11-09')
    expect(nextSchoolDay('2026-10-23', settings, data)?.date).toBe('2026-11-02')
    expect(briefNotificationText('wrapUp', at('2026-11-02T17:30:00'), settings, data).body).toBe('1 lesson for next time still needs planning.')
  })
})
