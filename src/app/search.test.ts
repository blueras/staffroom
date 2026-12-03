import { buildIndex, search } from './search'

const index = buildIndex({
  classes: [{ id: 'c', code: '10D', yearGroup: '10', subject: 'Computing', colour: 'blue' }],
  specs: [{ id: 's', board: 'B', qualification: 'Q', code: 'J1', source: 'user', points: [{ id: '1.2.3', ref: '1.2.3', title: 'Binary shifts' }] }],
  resources: [],
  assessments: [{ id: 'a', title: 'Mock 1', questions: [], createdAt: '', updatedAt: '' }],
})

describe('search', () => {
  it('finds spec points by number, classes by code and pages by words', () => {
    expect(search(index, '1.2.3')[0]).toMatchObject({ kind: 'Spec point', route: 'curriculum', params: { spec: 's', point: '1.2.3' } })
    expect(search(index, '10d')[0]).toMatchObject({ kind: 'Class', params: { classId: 'c' } })
    expect(search(index, 'data')[0].label).toMatch(/Assessments|Meeting report/)
    expect(search(index, 'mock')[0]).toMatchObject({ kind: 'Test' })
    expect(search(index, 'zzz')).toEqual([])
  })
})
