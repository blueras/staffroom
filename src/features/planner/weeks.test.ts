import { weekLetter } from './calendar'
import { referenceFor, weekName } from './weeks'

describe('week names', () => {
  it('uses the school’s own names', () => {
    expect(weekName('A', { A: '1', B: '2' })).toBe('Week 1')
    expect(weekName('B', { A: 'A', B: 'B' })).toBe('Week B')
    expect(weekName('A', { A: 'Blue week', B: 'Gold week' })).toBe('Blue week')
    expect(weekName('B', { A: '', B: '' })).toBe('Week B')
  })
})

describe('"this week is…"', () => {
  const settings = { timetableMode: 'weekAB' as const, weekABSkipsHolidays: false }
  it('sets up the pattern so this week has the chosen name, and it alternates', () => {
    for (const thisWeekIs of ['A', 'B'] as const) {
      const ref = referenceFor(thisWeekIs, '2026-12-03', settings)
      const s = { ...settings, weekAStartDate: ref }
      expect(weekLetter('2026-12-03', s)).toBe(thisWeekIs)
      expect(weekLetter('2026-12-10', s)).toBe(thisWeekIs === 'A' ? 'B' : 'A')
    }
  })

  it('works when holiday weeks don’t count', () => {
    const s = { timetableMode: 'weekAB' as const, weekABSkipsHolidays: true }
    const events = [{ id: 'h', title: 'Holiday', start: '2026-11-23', end: '2026-11-27', source: 'manual' as const, kind: 'holiday' as const }]
    const ref = referenceFor('B', '2026-12-03', s, events)
    expect(weekLetter('2026-12-03', { ...s, weekAStartDate: ref }, events)).toBe('B')
  })
})
