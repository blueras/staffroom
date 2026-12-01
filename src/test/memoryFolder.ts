/**
 * A tiny in-memory stand-in for a folder picked with showDirectoryPicker(),
 * so backup code can be tested without a real disk.
 */
class MemFile {
  kind = 'file' as const
  constructor(
    public name: string,
    public data: Blob = new Blob([]),
  ) {}
  async getFile() {
    const d = this.data
    return { name: this.name, text: () => d.text(), arrayBuffer: () => d.arrayBuffer(), type: d.type }
  }
  async createWritable() {
    const parts: (Blob | string)[] = []
    return {
      write: async (x: Blob | string) => {
        parts.push(x)
      },
      close: async () => {
        this.data = new Blob(parts)
      },
    }
  }
}

export class MemFolder {
  kind = 'directory' as const
  entriesMap = new Map<string, MemFile | MemFolder>()
  permission: 'granted' | 'prompt' = 'granted'
  constructor(public name = 'Staffroom backups') {}

  async getFileHandle(name: string, opts?: { create?: boolean }) {
    const e = this.entriesMap.get(name)
    if (e instanceof MemFile) return e
    if (!opts?.create) throw new DOMException('Not found', 'NotFoundError')
    const f = new MemFile(name)
    this.entriesMap.set(name, f)
    return f
  }
  async getDirectoryHandle(name: string, opts?: { create?: boolean }) {
    const e = this.entriesMap.get(name)
    if (e instanceof MemFolder) return e
    if (!opts?.create) throw new DOMException('Not found', 'NotFoundError')
    const d = new MemFolder(name)
    this.entriesMap.set(name, d)
    return d
  }
  async removeEntry(name: string) {
    this.entriesMap.delete(name)
  }
  async *entries() {
    for (const e of this.entriesMap) yield e
  }
  async queryPermission() {
    return this.permission
  }
  async requestPermission() {
    this.permission = 'granted'
    return this.permission
  }
  fileNames() {
    return [...this.entriesMap.keys()].sort()
  }
}

export const asFolder = (f: MemFolder) => f as unknown as FileSystemDirectoryHandle
