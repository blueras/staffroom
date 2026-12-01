// @vitest-environment node
// (Node keeps Blobs intact in IndexedDB; the jsdom test browser does not.)
import { StaffroomDB } from '../data/db'
import { asFolder, MemFolder } from '../test/memoryFolder'
import { backupFileName, blobToDataUrl, createBackup, dataUrlToBlob, restoreBackup } from './backup'
import { folderBlobReader, listBackups, readBackupData, writeBackupToFolder } from './backupFolder'

async function seed(database: StaffroomDB) {
  await database.settings.put({ id: 'main', firstName: 'Sam' } as never)
  await database.classes.put({ id: 'c1', code: '10D', yearGroup: '10', subject: 'Computing', colour: 'primary' })
  await database.tasks.put({ id: 't1', title: 'Mark mocks', done: false })
  await database.themes.put({ id: 'mine', name: 'Mine' } as never)
  await database.fonts.put({
    id: 'f1',
    family: 'My Font',
    fileName: 'my.woff2',
    blob: new Blob(['font-bytes'], { type: 'font/woff2' }),
    createdAt: '2026-12-01',
  })
  await database.meta.put({ key: 'backupFolder', value: 'device-only' })
}

describe('backup and restore', () => {
  let source: StaffroomDB
  let target: StaffroomDB

  beforeEach(() => {
    source = new StaffroomDB(`src-${crypto.randomUUID()}`)
    target = new StaffroomDB(`dst-${crypto.randomUUID()}`)
  })
  afterEach(async () => {
    await source.delete()
    await target.delete()
  })

  it('brings everything back into an empty device through a folder', async () => {
    await seed(source)
    const folder = new MemFolder()
    await writeBackupToFolder(asFolder(folder), await createBackup(source, '1.0.0'), 'staffroom-backup-2026-12-01.json')

    expect(folder.fileNames()).toEqual(['files', 'staffroom-backup-2026-12-01.json'])
    const data = await readBackupData(asFolder(folder), 'staffroom-backup-2026-12-01.json')
    const result = await restoreBackup(target, data!, folderBlobReader(asFolder(folder)))

    expect(result.missingFiles).toBe(0)
    expect((await target.settings.get('main'))?.firstName).toBe('Sam')
    expect(await target.classes.toArray()).toHaveLength(1)
    expect(await target.tasks.get('t1')).toEqual({ id: 't1', title: 'Mark mocks', done: false })
    const font = await target.fonts.get('f1')
    expect(font?.family).toBe('My Font')
    expect(await new Response(font!.blob).text()).toBe('font-bytes')
  })

  it('never includes device-only data', async () => {
    await seed(source)
    const { data } = await createBackup(source, '1.0.0')
    expect(JSON.stringify(data)).not.toContain('device-only')
    expect(Object.keys(data.tables)).not.toContain('meta')
  })

  it('replaces what was on the device, but keeps device-only data', async () => {
    await seed(source)
    await target.tasks.put({ id: 'old', title: 'Old task', done: true })
    await target.meta.put({ key: 'backupFolder', value: 'keep me' })
    const { data, blobs } = await createBackup(source, '1.0.0')
    await restoreBackup(target, data, async (key) => blobs.get(key))
    expect(await target.tasks.get('old')).toBeUndefined()
    expect((await target.meta.get('backupFolder'))?.value).toBe('keep me')
  })

  it('keeps only the newest 14 backups and tidies unused files', async () => {
    await seed(source)
    const folder = new MemFolder()
    for (let day = 1; day <= 16; day++) {
      await writeBackupToFolder(
        asFolder(folder),
        await createBackup(source, '1.0.0'),
        backupFileName(new Date(2026, 11, day)),
      )
    }
    const names = await listBackups(asFolder(folder))
    expect(names).toHaveLength(14)
    expect(names[0]).toBe('staffroom-backup-2026-12-16.json')
    expect(names.at(-1)).toBe('staffroom-backup-2026-12-03.json')

    await source.fonts.clear()
    await writeBackupToFolder(asFolder(folder), await createBackup(source, '1.0.0'), 'staffroom-backup-2026-12-17.json')
    const files = (folder.entriesMap.get('files') as MemFolder).fileNames()
    expect(files).toEqual(['fonts-f1']) // still used by older backups
  })

  it('restores a single downloaded file with embedded files', async () => {
    await seed(source)
    const { data, blobs } = await createBackup(source, '1.0.0')
    const embedded: Record<string, string> = {}
    for (const [k, b] of blobs) embedded[k] = await blobToDataUrl(b)
    const json = JSON.parse(JSON.stringify({ ...data, embeddedBlobs: embedded }))
    await restoreBackup(target, json, async (key) => dataUrlToBlob(json.embeddedBlobs[key]))
    expect(await new Response((await target.fonts.get('f1'))!.blob).text()).toBe('font-bytes')
  })

  it('refuses something that is not a backup', async () => {
    await expect(restoreBackup(target, { hello: 1 } as never, async () => undefined)).rejects.toThrow()
  })

  it('names backups by day', () => {
    expect(backupFileName(new Date(2026, 0, 5))).toBe('staffroom-backup-2026-01-05.json')
  })
})

describe('backup privacy', () => {
  it('never includes AI keys or the AI cache', async () => {
    const database = new StaffroomDB(`ai-${crypto.randomUUID()}`)
    await database.aiProviders.put({
      id: 'p1',
      name: 'Groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      apiKey: 'sk-secret-key',
      model: 'm',
      enabled: true,
      priority: 1,
    })
    await database.aiCache.put({ key: 'k', value: 'cached', createdAt: 'x' })
    const { data } = await createBackup(database, '1.0.0')
    expect(JSON.stringify(data)).not.toContain('sk-secret-key')
    expect(Object.keys(data.tables)).not.toContain('aiProviders')
    expect(Object.keys(data.tables)).not.toContain('aiCache')
    await database.delete()
  })
})
