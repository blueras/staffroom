import type { StaffroomDB } from '../data/db'

/**
 * What goes into a backup. This is an allow-list on purpose: anything not named here
 * (device-only `meta`, `aiProviders` with their keys, and `aiCache`) is never backed up.
 */
export const BACKUP_TABLES = [
  'settings',
  'classes',
  'timetableSlots',
  'calendarEvents',
  'lessons',
  'resources',
  'tasks',
  'themes',
  'resourceVersions',
  'specs',
  'assessments',
  'classResults',
  'schemes',
] as const

/** Tables whose records carry a `blob`. Blobs are saved as separate files next to the backup. */
export const BLOB_TABLES = ['files', 'fonts'] as const

type DataTable = (typeof BACKUP_TABLES)[number]
type BlobTable = (typeof BLOB_TABLES)[number]

export interface BlobRecordMeta {
  id: string
  blobKey: string
  blobType: string
  [field: string]: unknown
}

export interface BackupData {
  format: 'staffroom-backup'
  version: 1
  appVersion: string
  createdAt: string
  tables: Record<DataTable, unknown[]>
  blobTables: Record<BlobTable, BlobRecordMeta[]>
  /** Only in single-file downloads: blobs as data: URLs, keyed by blobKey. */
  embeddedBlobs?: Record<string, string>
}

export const blobKey = (table: BlobTable, id: string) => `${table}-${id}`

export interface CreatedBackup {
  data: BackupData
  blobs: Map<string, Blob>
}

export async function createBackup(db: StaffroomDB, appVersion: string): Promise<CreatedBackup> {
  const tables = {} as Record<DataTable, unknown[]>
  for (const name of BACKUP_TABLES) tables[name] = await db.table(name).toArray()

  const blobs = new Map<string, Blob>()
  const blobTables = {} as Record<BlobTable, BlobRecordMeta[]>
  for (const name of BLOB_TABLES) {
    const rows = (await db.table(name).toArray()) as { id: string; blob: Blob }[]
    blobTables[name] = rows.map(({ blob, ...rest }) => {
      const key = blobKey(name, rest.id)
      blobs.set(key, blob)
      return { ...rest, blobKey: key, blobType: blob.type }
    })
  }

  return {
    data: { format: 'staffroom-backup', version: 1, appVersion, createdAt: new Date().toISOString(), tables, blobTables },
    blobs,
  }
}

export function isBackupData(value: unknown): value is BackupData {
  const v = value as BackupData | null
  return Boolean(v && v.format === 'staffroom-backup' && v.version === 1 && v.tables && v.blobTables)
}

export interface RestoreResult {
  records: number
  missingFiles: number
}

/**
 * Replaces everything on this device with the backup. Device-only data (meta) is kept.
 * `getBlob` supplies each saved file; records whose file is missing are skipped and counted.
 */
export async function restoreBackup(
  db: StaffroomDB,
  data: BackupData,
  getBlob: (key: string, type: string) => Promise<Blob | undefined>,
): Promise<RestoreResult> {
  if (!isBackupData(data)) throw new Error("This isn't a Staffroom backup.")

  // Read every file first: IndexedDB transactions can't wait on other work.
  const blobRows: Record<BlobTable, unknown[]> = { files: [], fonts: [] }
  let missingFiles = 0
  for (const name of BLOB_TABLES) {
    for (const meta of data.blobTables[name] ?? []) {
      const { blobKey: key, blobType, ...rest } = meta
      const blob = await getBlob(key, blobType)
      if (blob) blobRows[name].push({ ...rest, blob })
      else missingFiles++
    }
  }

  let records = 0
  const all = [...BACKUP_TABLES, ...BLOB_TABLES].map((n) => db.table(n))
  await db.transaction('rw', all, async () => {
    for (const name of BACKUP_TABLES) {
      const rows = Array.isArray(data.tables[name]) ? data.tables[name] : []
      await db.table(name).clear()
      await db.table(name).bulkPut(rows)
      records += rows.length
    }
    for (const name of BLOB_TABLES) {
      await db.table(name).clear()
      await db.table(name).bulkPut(blobRows[name])
      records += blobRows[name].length
    }
  })
  return { records, missingFiles }
}

/** File name for a backup made on a given day, e.g. staffroom-backup-2026-12-01.json */
export function backupFileName(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `staffroom-backup-${y}-${m}-${d}.json`
}

export const BACKUP_NAME_PATTERN = /^staffroom-backup-\d{4}-\d{2}-\d{2}\.json$/

export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`
}

export function dataUrlToBlob(url: string): Blob | undefined {
  const match = /^data:([^;,]*);base64,(.*)$/.exec(url)
  if (!match) return undefined
  const binary = atob(match[2])
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: match[1] })
}
