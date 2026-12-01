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
})
