import { StaffroomDB } from './db'
import { createRepository } from './repository'
import type { SchoolClass } from './types'

describe('createRepository', () => {
  let database: StaffroomDB

  beforeEach(() => {
    database = new StaffroomDB(`test-${crypto.randomUUID()}`)
  })
  afterEach(async () => {
    await database.delete()
  })

  it('adds, reads, updates and removes records', async () => {
    const repo = createRepository<SchoolClass>(database.classes)
    const created = await repo.save({ code: '10D', yearGroup: '10', subject: 'Computing', colour: 'primary' })
    expect(created.id).toBeTruthy()
    expect(await repo.get(created.id)).toEqual(created)

    await repo.save({ ...created, code: '10E' })
    expect(await repo.list()).toEqual([{ ...created, code: '10E' }])

    await repo.remove(created.id)
    expect(await repo.list()).toEqual([])
  })
})
