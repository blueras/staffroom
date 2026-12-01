import { kindOf } from './extract'
import type { ImportItem } from './libraryStore'

/** Walks a folder picked with showDirectoryPicker and collects .pptx, .docx and .pdf files. */
export async function collectFromFolder(dir: FileSystemDirectoryHandle, path = ''): Promise<ImportItem[]> {
  const items: ImportItem[] = []
  for await (const [name, handle] of dir.entries()) {
    if (name.startsWith('.') || name.startsWith('~$')) continue
    if (handle.kind === 'directory') {
      items.push(...(await collectFromFolder(handle as FileSystemDirectoryHandle, path ? `${path}/${name}` : name)))
    } else if (kindOf(name)) {
      items.push({ file: await (handle as FileSystemFileHandle).getFile(), path: path || undefined })
    }
  }
  return items
}

/** For <input webkitdirectory>: the folder path comes from webkitRelativePath (minus the top folder). */
export function collectFromInput(files: FileList): ImportItem[] {
  return [...files]
    .filter((f) => kindOf(f.name) && !f.name.startsWith('~$'))
    .map((f) => {
      const parts = (f.webkitRelativePath || f.name).split('/')
      return { file: f, path: parts.slice(1, -1).join('/') || undefined }
    })
}
