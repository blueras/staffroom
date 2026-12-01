import { StaffroomDB } from './db'
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings'

describe('settings', () => {
  let database: StaffroomDB

  beforeEach(() => {
    database = new StaffroomDB(`test-${crypto.randomUUID()}`)
  })
  afterEach(async () => {
    await database.delete()
  })

  it('returns defaults when nothing is saved', async () => {
    const s = await loadSettings(database)
    expect(s.lessonLengthMinutes).toBe(60)
    expect(s.morningBriefTime).toBe('07:30')
    expect(s.firstName).toBe('')
  })

  it('saves and reloads settings', async () => {
    const { id: _id, updatedAt: _u, ...input } = DEFAULT_SETTINGS
    await saveSettings(database, { ...input, firstName: 'Sam', subjects: ['Computing', 'PSHE'] })
    database.close()

    const reopened = new StaffroomDB(database.name)
    const s = await loadSettings(reopened)
    expect(s.firstName).toBe('Sam')
    expect(s.subjects).toEqual(['Computing', 'PSHE'])
    expect(s.updatedAt).not.toBe('')
    reopened.close()
  })

  it('fills in fields missing from older saved data', async () => {
    await database.settings.put({ id: 'main', firstName: 'Alex' } as never)
    const s = await loadSettings(database)
    expect(s.firstName).toBe('Alex')
    expect(s.lessonLengthMinutes).toBe(60)
    expect(s.workingHours).toEqual(DEFAULT_SETTINGS.workingHours)
  })
})
