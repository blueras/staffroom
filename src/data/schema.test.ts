import { StaffroomDB } from './db'

// Guard for CLAUDE.md rule 1: no pupil-level data. Fails if a table or index
// that sounds like pupil data is ever added, so it gets a conscious review.
describe('database schema', () => {
  it('has no pupil-level tables or indexes', () => {
    const database = new StaffroomDB('schema-check')
    const names = database.tables.flatMap((t) => [t.name, ...t.schema.indexes.map((i) => i.name)])
    for (const name of names) {
      expect(name.toLowerCase()).not.toMatch(/pupil|student|learner|child/)
    }
    database.close()
  })

  it('class results hold only class-level fields', async () => {
    // If someone adds a field here, this test makes them think about rule 1.
    const allowed = ['id', 'assessmentId', 'classId', 'date', 'averages', 'sat', 'method', 'createdAt']
    const sample: import('../features/assess/types').ClassResult = {
      id: 'r', assessmentId: 'a', classId: 'c', date: '2026-12-01', averages: { q1: 2.5 }, sat: 28, method: 'pasted', createdAt: 'x',
    }
    expect(Object.keys(sample).sort()).toEqual(allowed.sort())
  })
})
