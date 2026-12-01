/**
 * Folder access (File System Access API, Chrome and Edge). Kept behind this adapter so the
 * Tauri desktop app can swap in real file paths later.
 */

type PermissionMode = { mode: 'readwrite' }
type Permission = 'granted' | 'denied' | 'prompt'

export interface DirectoryHandle extends FileSystemDirectoryHandle {
  queryPermission?: (d: PermissionMode) => Promise<Permission>
  requestPermission?: (d: PermissionMode) => Promise<Permission>
}

declare global {
  interface Window {
    showDirectoryPicker?: (options?: { id?: string; mode?: 'read' | 'readwrite'; startIn?: string }) => Promise<DirectoryHandle>
  }
}

export function canPickFolders(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function'
}

/** Opens the folder picker. Returns undefined if the user cancels. */
export async function pickFolder(): Promise<DirectoryHandle | undefined> {
  if (!window.showDirectoryPicker) return undefined
  try {
    return await window.showDirectoryPicker({ id: 'staffroom-backup', mode: 'readwrite', startIn: 'documents' })
  } catch (e) {
    if ((e as DOMException).name === 'AbortError') return undefined
    throw e
  }
}

export async function folderPermission(dir: DirectoryHandle): Promise<Permission> {
  return dir.queryPermission ? dir.queryPermission({ mode: 'readwrite' }) : 'granted'
}

/** Must be called from a click: browsers only show the permission prompt after a user action. */
export async function requestFolderPermission(dir: DirectoryHandle): Promise<boolean> {
  if (!dir.requestPermission) return true
  return (await dir.requestPermission({ mode: 'readwrite' })) === 'granted'
}

export async function writeFile(dir: FileSystemDirectoryHandle, name: string, data: Blob | string): Promise<void> {
  const handle = await dir.getFileHandle(name, { create: true })
  const writable = await handle.createWritable()
  await writable.write(data)
  await writable.close()
}

export async function fileExists(dir: FileSystemDirectoryHandle, name: string): Promise<boolean> {
  try {
    await dir.getFileHandle(name)
    return true
  } catch {
    return false
  }
}

export async function readFile(dir: FileSystemDirectoryHandle, name: string): Promise<File | undefined> {
  try {
    return await (await dir.getFileHandle(name)).getFile()
  } catch {
    return undefined
  }
}

export async function listFileNames(dir: FileSystemDirectoryHandle): Promise<string[]> {
  const names: string[] = []
  for await (const [name, handle] of dir.entries()) if (handle.kind === 'file') names.push(name)
  return names
}
