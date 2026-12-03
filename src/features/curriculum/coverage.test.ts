import type { Lesson } from '../../data/types'
import type { Spec } from '../specs/types'
import { coverage, coverageSummary, nextInScheme, suggestScheme } from './coverage'

const spec: Spec = {
  id: 's',
  board: 'B',
  qualification: 'Q',
  code: 'C',
  source: 'user',
  points: [
    { id: '1', ref: '1', title: 'Area' },
    { id: '1.1', ref: '1.1', title: 'A', parentRef: '1' },
    { id: '1.2', ref: '1.2', title: 'B', parentRef: '1' },
    { id: '2', ref: '2', title: 'C' },
  ],
}
const lesson = (date: string, ref: string, classId = 'c1', status: Lesson['status'] = 'planned'): Lesson => ({
  id: `${date}${ref}${classId}`,
  classId,
  date,
  period: 1,
  title: 'L',
  specPointIds: [`s:${ref}`],
  resourceIds: [],
  status,
})

describe('curriculum coverage', () => {
  const lessons = [lesson('2026-11-01', '1.1'), lesson('2026-12-20', '1.2'), lesson('2026-11-05', '2', 'c2')]

  it('marks points taught, planned or not covered, per class', () => {
    const cov = coverage(spec, lessons, [], '2026-12-01', 'c1')
    expect(cov.get('1.1')?.status).toBe('taught')
    expect(cov.get('1.2')?.status).toBe('planned')
    expect(cov.get('2')?.status).toBe('none')
    expect(cov.get('1')?.status).toBe('planned') // heading: some children covered
    expect(coverage(spec, lessons, [], '2026-12-01').get('2')?.status).toBe('taught') // all classes
    expect(coverageSummary(spec, cov)).toEqual({ taught: 1, planned: 1, total: 3 })
  })

  it('suggests a scheme in spec order and finds what’s next', () => {
    const blocks = suggestScheme(spec, ['Autumn 1', 'Autumn 2'])
    expect(blocks.map((b) => b.refs)).toEqual([['1.1', '1.2'], ['2']])
    const cov = coverage(spec, lessons, [], '2026-12-01', 'c1')
    expect(nextInScheme({ id: 'x', classId: 'c1', specId: 's', blocks, updatedAt: '' }, cov)).toEqual({ block: 'Autumn 2', ref: '2' })
  })
})
