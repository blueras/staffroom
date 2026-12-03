import { analyse, band, extremes, latestStrength, trend } from './analysis'
import { summarisePaste } from './paste'
import { strategiesFor } from './strategies'
import type { Assessment, ClassResult } from './types'

const a: Assessment = {
  id: 'a1',
  title: 'Mock 1',
  specId: 's',
  createdAt: '',
  updatedAt: '',
  questions: [
    { id: 'q1', label: '1', maxMarks: 4, specRefs: ['1.1'], skill: 'recall' },
    { id: 'q2', label: '2', maxMarks: 6, specRefs: ['1.1', '1.2'], skill: 'application' },
    { id: 'q3', label: '3', maxMarks: 10, specRefs: ['2.1'], skill: 'extended' },
  ],
}
const r = (averages: Record<string, number>, date = '2026-11-01', id = 'r1'): ClassResult => ({
  id,
  assessmentId: 'a1',
  classId: 'c',
  date,
  averages,
  method: 'averages',
  createdAt: '',
})

describe('analysis', () => {
  it('works out percentages by question, spec point and skill', () => {
    const x = analyse(a, r({ q1: 3, q2: 3, q3: 2 }))
    expect(x.overall).toBe(40)
    expect(x.byQuestion.map((q) => q.percent)).toEqual([75, 50, 20])
    // 1.1 gets all of q1 and half of q2: (3 + 1.5) / (4 + 3)
    expect(x.bySpecPoint.find((p) => p.key === '1.1')?.percent).toBe(64.3)
    expect(x.bySpecPoint.find((p) => p.key === '1.2')?.percent).toBe(50)
    expect(x.bySkill.find((s) => s.key === 'extended')?.percent).toBe(20)
  })

  it('bands with symbols and finds strengths, gaps and changes', () => {
    expect([band(80), band(55), band(10)]).toEqual(['secure', 'developing', 'gap'])
    const now = analyse(a, r({ q1: 4, q2: 3, q3: 2 }))
    const ex = extremes(now.bySpecPoint, 1)
    expect(ex.strongest[0].key).toBe('1.1')
    expect(ex.weakest[0].key).toBe('2.1')
    const before = analyse(a, r({ q1: 2, q2: 3, q3: 2 }))
    expect(trend(now, before).get('1.1')).toBeGreaterThan(0)
  })

  it('keeps the latest strength for each spec point', () => {
    const s = latestStrength([a], [r({ q1: 1, q2: 0, q3: 0 }, '2026-10-01', 'old'), r({ q1: 4, q2: 6, q3: 9 }, '2026-11-01', 'new')], 'c', 's')
    expect(s.get('1.1')?.percent).toBe(100)
    expect(s.get('2.1')?.date).toBe('2026-11-01')
  })

  it('suggests strategies by skill and band', () => {
    expect(strategiesFor('recall', 'gap')).toHaveLength(4)
    expect(strategiesFor('extended', 'secure')).toHaveLength(1)
  })
})

describe('paste, then forget', () => {
  it('averages each marks column and ignores name columns', () => {
    const s = summarisePaste('Name\tQ1\tQ2\tQ3\nPupil A\t4\t3\t8\nPupil B\t2\t5\t6\nPupil C\t3\t4\t\n')
    expect(s).toEqual({ averages: [3, 4, 7], rows: 3, ignoredColumns: 1, headers: ['Q1', 'Q2', 'Q3'] })
    // Only averages and counts come back: no rows, no names.
    expect(JSON.stringify(s)).not.toMatch(/Pupil/)
  })

  it('works with commas and no header row', () => {
    expect(summarisePaste('1,2\n3,4')).toEqual({ averages: [2, 3], rows: 2, ignoredColumns: 0, headers: undefined })
  })

  it('returns nothing when there are no marks', () => {
    expect(summarisePaste('just some words\nmore words')).toBeNull()
    expect(summarisePaste('')).toBeNull()
  })
})
