import { create } from 'zustand'
import { db } from '../data/db'
import { deleteMeta, getMeta, setMeta } from '../data/meta'
import {
  canPickFolders,
  folderPermission,
  pickFolder,
  requestFolderPermission,
  type DirectoryHandle,
} from '../platform/directory'
import { downloadTextFile } from '../platform/files'
import {
  backupFileName,
  blobToDataUrl,
  createBackup,
  dataUrlToBlob,
  isBackupData,
  restoreBackup,
  type RestoreResult,
} from './backup'
import { folderBlobReader, listBackups, readBackupData, writeBackupToFolder } from './backupFolder'

const FOLDER_KEY = 'backupFolder'
const LAST_KEY = 'lastBackupAt'
/** Nag if the last backup is older than this. */
export const NAG_AFTER_DAYS = 2

export type FolderAccess = 'none' | 'granted' | 'needs-click' | 'unsupported'

interface BackupState {
  ready: boolean
  folder?: DirectoryHandle
  access: FolderAccess
  lastBackupAt?: string
  busy: boolean
  message?: { ok: boolean; text: string }
  /** Hidden for this session after "Not now". */
  nagDismissed: boolean
  init: (opts?: { auto?: boolean }) => Promise<void>
  chooseFolder: () => Promise<void>
  backUpNow: () => Promise<boolean>
  forgetFolder: () => Promise<void>
  listFolderBackups: () => Promise<string[]>
  restoreFromFolder: (name?: string, folder?: DirectoryHandle) => Promise<RestoreResult | undefined>
  pickFolderAndListBackups: () => Promise<{ folder: DirectoryHandle; names: string[] } | undefined>
  downloadBackup: () => Promise<void>
  restoreFromFile: (file: File) => Promise<RestoreResult | undefined>
  dismissNag: () => void
}

function isSameDay(iso: string | undefined, now = new Date()): boolean {
  if (!iso) return false
  const d = new Date(iso)
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
}

export function backupIsOverdue(lastBackupAt: string | undefined, now = new Date()): boolean {
  if (!lastBackupAt) return true
  return now.getTime() - new Date(lastBackupAt).getTime() > NAG_AFTER_DAYS * 24 * 60 * 60 * 1000
}

const restoredMessage = (r: RestoreResult) =>
  `✓ Restored ${r.records} items.${r.missingFiles ? ` ${r.missingFiles} saved files were missing from the folder.` : ''} Reloading…`

export const useBackupStore = create<BackupState>((set, get) => ({
  ready: false,
  access: canPickFolders() ? 'none' : 'unsupported',
  busy: false,
  nagDismissed: false,

  async init({ auto = true } = {}) {
    const folder = await getMeta<DirectoryHandle>(FOLDER_KEY)
    const lastBackupAt = await getMeta<string>(LAST_KEY)
    let access: FolderAccess = canPickFolders() ? 'none' : 'unsupported'
    if (folder) access = (await folderPermission(folder)) === 'granted' ? 'granted' : 'needs-click'
    set({ ready: true, folder, access, lastBackupAt })
    // First open of the day: back up quietly if the browser still allows it.
    if (auto && access === 'granted' && !isSameDay(lastBackupAt)) await get().backUpNow()
  },

  async chooseFolder() {
    const folder = await pickFolder()
    if (!folder) return
    await setMeta(FOLDER_KEY, folder)
    set({ folder, access: 'granted' })
    await get().backUpNow()
  },

  async backUpNow() {
    const { folder } = get()
    if (!folder) {
      set({ message: { ok: false, text: '! Choose a backup folder first.' } })
      return false
    }
    set({ busy: true, message: undefined })
    try {
      if ((await folderPermission(folder)) !== 'granted' && !(await requestFolderPermission(folder))) {
        set({ access: 'needs-click', message: { ok: false, text: '! Staffroom wasn’t allowed to use the folder. Click “Back up now” and choose Allow.' } })
        return false
      }
      const now = new Date()
      await writeBackupToFolder(folder, await createBackup(db, __APP_VERSION__), backupFileName(now))
      const lastBackupAt = now.toISOString()
      await setMeta(LAST_KEY, lastBackupAt)
      set({ access: 'granted', lastBackupAt, message: { ok: true, text: '✓ Backed up.' } })
      return true
    } catch {
      set({ message: { ok: false, text: '! The backup didn’t finish. Check the folder still exists, then try again.' } })
      return false
    } finally {
      set({ busy: false })
    }
  },

  async forgetFolder() {
    await deleteMeta(FOLDER_KEY)
    set({ folder: undefined, access: canPickFolders() ? 'none' : 'unsupported', message: undefined })
  },

  async listFolderBackups() {
    const { folder } = get()
    return folder ? listBackups(folder) : []
  },

  async pickFolderAndListBackups() {
    const folder = await pickFolder()
    if (!folder) return undefined
    const names = await listBackups(folder)
    if (!names.length) {
      set({ message: { ok: false, text: '! No Staffroom backups in that folder. Choose the folder you backed up to.' } })
      return undefined
    }
    return { folder, names }
  },

  async restoreFromFolder(name, folderArg) {
    const folder = folderArg ?? get().folder
    if (!folder) return undefined
    set({ busy: true, message: undefined })
    try {
      if ((await folderPermission(folder)) !== 'granted' && !(await requestFolderPermission(folder))) {
        set({ message: { ok: false, text: '! Staffroom wasn’t allowed to read the folder.' } })
        return undefined
      }
      const fileName = name ?? (await listBackups(folder))[0]
      const data = fileName ? await readBackupData(folder, fileName) : undefined
      if (!data) {
        set({ message: { ok: false, text: '! That backup couldn’t be read.' } })
        return undefined
      }
      const result = await restoreBackup(db, data, folderBlobReader(folder))
      // Keep backing up to the same folder after restoring.
      await setMeta(FOLDER_KEY, folder)
      await setMeta(LAST_KEY, new Date().toISOString())
      set({ folder, access: 'granted', message: { ok: true, text: restoredMessage(result) } })
      return result
    } catch {
      set({ message: { ok: false, text: '! Restoring didn’t work. Nothing was changed.' } })
      return undefined
    } finally {
      set({ busy: false })
    }
  },

  async downloadBackup() {
    set({ busy: true })
    try {
      const { data, blobs } = await createBackup(db, __APP_VERSION__)
      const embeddedBlobs: Record<string, string> = {}
      for (const [key, blob] of blobs) embeddedBlobs[key] = await blobToDataUrl(blob)
      downloadTextFile(backupFileName(new Date()), JSON.stringify({ ...data, embeddedBlobs }), 'application/json')
      const lastBackupAt = new Date().toISOString()
      if (get().access === 'unsupported') await setMeta(LAST_KEY, lastBackupAt)
      set({ lastBackupAt: get().access === 'unsupported' ? lastBackupAt : get().lastBackupAt, message: { ok: true, text: '✓ Backup file downloaded. Keep it somewhere safe, like OneDrive.' } })
    } finally {
      set({ busy: false })
    }
  },

  async restoreFromFile(file) {
    set({ busy: true, message: undefined })
    try {
      const data: unknown = JSON.parse(await file.text())
      if (!isBackupData(data)) throw new Error('not a backup')
      const result = await restoreBackup(db, data, async (key) => {
        const url = data.embeddedBlobs?.[key]
        return url ? dataUrlToBlob(url) : undefined
      })
      set({ message: { ok: true, text: restoredMessage(result) } })
      return result
    } catch {
      set({ message: { ok: false, text: '! That file isn’t a Staffroom backup. Nothing was changed.' } })
      return undefined
    } finally {
      set({ busy: false })
    }
  },

  dismissNag: () => set({ nagDismissed: true }),
}))
