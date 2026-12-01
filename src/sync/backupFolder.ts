import { fileExists, listFileNames, readFile, writeFile } from '../platform/directory'
import { BACKUP_NAME_PATTERN, isBackupData, type BackupData, type CreatedBackup } from './backup'

export const KEEP_BACKUPS = 14
const FILES_DIR = 'files'

/** Writes today's backup (replacing an earlier one from today) and tidies up old ones. */
export async function writeBackupToFolder(
  dir: FileSystemDirectoryHandle,
  { data, blobs }: CreatedBackup,
  fileName: string,
): Promise<void> {
  const filesDir = await dir.getDirectoryHandle(FILES_DIR, { create: true })
  // Files never change once stored (each has its own id), so only new ones are written.
  for (const [key, blob] of blobs) {
    if (!(await fileExists(filesDir, key))) await writeFile(filesDir, key, blob)
  }
  await writeFile(dir, fileName, JSON.stringify(data))
  await pruneBackups(dir)
}

export async function listBackups(dir: FileSystemDirectoryHandle): Promise<string[]> {
  return (await listFileNames(dir)).filter((n) => BACKUP_NAME_PATTERN.test(n)).sort().reverse()
}

/** Keeps the newest 14 backups and deletes saved files that none of them use. */
export async function pruneBackups(dir: FileSystemDirectoryHandle, keep = KEEP_BACKUPS): Promise<void> {
  const names = await listBackups(dir)
  for (const old of names.slice(keep)) await dir.removeEntry(old)

  const used = new Set<string>()
  for (const name of names.slice(0, keep)) {
    const data = await readBackupData(dir, name)
    if (!data) continue
    for (const rows of Object.values(data.blobTables)) for (const r of rows) used.add(r.blobKey)
  }
  let filesDir: FileSystemDirectoryHandle
  try {
    filesDir = await dir.getDirectoryHandle(FILES_DIR)
  } catch {
    return
  }
  for (const name of await listFileNames(filesDir)) {
    if (!used.has(name)) await filesDir.removeEntry(name)
  }
}

export async function readBackupData(dir: FileSystemDirectoryHandle, name: string): Promise<BackupData | undefined> {
  const file = await readFile(dir, name)
  if (!file) return undefined
  try {
    const data: unknown = JSON.parse(await file.text())
    return isBackupData(data) ? data : undefined
  } catch {
    return undefined
  }
}

export function folderBlobReader(dir: FileSystemDirectoryHandle) {
  return async (key: string, type: string): Promise<Blob | undefined> => {
    try {
      const file = await readFile(await dir.getDirectoryHandle(FILES_DIR), key)
      return file ? new Blob([await file.arrayBuffer()], { type }) : undefined
    } catch {
      return undefined
    }
  }
}
