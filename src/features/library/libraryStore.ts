import { create } from 'zustand'
import type { ImportedContent, MadeContent, ResourceContent } from '../../data/content'
import { blockText } from '../../data/content'
import { db } from '../../data/db'
import { newId } from '../../data/repository'
import type { Resource, ResourceVersion } from '../../data/types'
import { extractFile, kindOf, sha256 } from './extract'

export interface ImportItem {
  file: File
  /** Folder path inside the chosen folder, e.g. "Year 10/Binary". Folder names become tags. */
  path?: string
}

export interface ImportProgress {
  done: number
  total: number
  current?: string
}

export interface ImportResult {
  imported: number
  updated: number
  duplicates: string[]
  failed: string[]
}

const MAX_FILE = 100 * 1024 * 1024
const typeFor = { pptx: 'slides', docx: 'worksheet', pdf: 'other' } as const

const titleFrom = (name: string) => name.replace(/\.(pptx|docx|pdf)$/i, '').replace(/[_]+/g, ' ').trim()

interface LibraryState {
  resources: Resource[]
  load: () => Promise<void>
  importFiles: (items: ImportItem[], onProgress?: (p: ImportProgress) => void) => Promise<ImportResult>
  saveMade: (r: Omit<Resource, 'id' | 'version' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Resource>
  update: (id: string, changes: Partial<Pick<Resource, 'title' | 'tags' | 'classIds' | 'topic' | 'favourite' | 'aiDraft' | 'themeId'>>) => Promise<void>
  remove: (id: string) => Promise<void>
  versions: (id: string) => Promise<ResourceVersion[]>
  restoreVersion: (v: ResourceVersion) => Promise<void>
}

async function keepVersion(r: Resource) {
  await db.resourceVersions.put({
    id: newId(),
    resourceId: r.id,
    version: r.version,
    savedAt: r.updatedAt,
    title: r.title,
    content: r.content,
  })
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  resources: [],

  async load() {
    set({ resources: await db.resources.toArray() })
  },

  async importFiles(items, onProgress) {
    const result: ImportResult = { imported: 0, updated: 0, duplicates: [], failed: [] }
    const known = new Map<string, Resource>()
    for (const r of get().resources) {
      const c = r.content as ResourceContent
      if (c?.kind === 'imported') known.set(c.hash, r)
    }

    for (const [i, { file, path }] of items.entries()) {
      onProgress?.({ done: i, total: items.length, current: file.name })
      // Let the page breathe between files, so a big folder never freezes the app.
      await new Promise((r) => setTimeout(r, 0))
      const kind = kindOf(file.name)
      if (!kind || file.size > MAX_FILE) {
        result.failed.push(file.name)
        continue
      }
      try {
        const data = await file.arrayBuffer()
        const hash = await sha256(data)
        if (known.has(hash)) {
          result.duplicates.push(file.name)
          continue
        }
        const extracted = await extractFile(data, file.name)
        const now = new Date().toISOString()
        const fileId = newId()
        await db.files.put({ id: fileId, name: file.name, mimeType: file.type, blob: file, createdAt: now })
        let thumbnailFileId: string | undefined
        if (extracted.thumbnail) {
          thumbnailFileId = newId()
          await db.files.put({ id: thumbnailFileId, name: 'thumbnail', mimeType: extracted.thumbnail.type, blob: extracted.thumbnail, createdAt: now })
        }
        const content: ImportedContent = { kind: 'imported', fileId, thumbnailFileId, pages: extracted.pages, hash, folderPath: path }
        const tags = (path ?? '').split('/').map((t) => t.trim()).filter(Boolean)

        // Same file name in the same folder, but changed: keep the old one as an earlier version.
        const previous = get().resources.find((r) => r.sourceFileName === file.name && (r.content as ImportedContent)?.folderPath === path)
        if (previous) {
          await keepVersion(previous)
          const updated: Resource = { ...previous, content, version: previous.version + 1, updatedAt: now }
          await db.resources.put(updated)
          set((s) => ({ resources: s.resources.map((r) => (r.id === updated.id ? updated : r)) }))
          known.set(hash, updated)
          result.updated++
          continue
        }
        const resource: Resource = {
          id: newId(),
          type: typeFor[kind],
          title: titleFrom(file.name),
          tags,
          classIds: [],
          topic: '',
          specPointIds: [],
          themeId: '',
          content,
          sourceFileName: file.name,
          version: 1,
          createdAt: now,
          updatedAt: now,
          aiDraft: false,
          imageCredits: [],
        }
        await db.resources.put(resource)
        set((s) => ({ resources: [...s.resources, resource] }))
        known.set(hash, resource)
        result.imported++
      } catch {
        result.failed.push(file.name)
      }
    }
    onProgress?.({ done: items.length, total: items.length })
    return result
  },

  async saveMade(input) {
    const now = new Date().toISOString()
    const existing = input.id ? get().resources.find((r) => r.id === input.id) : undefined
    if (existing) await keepVersion(existing)
    const record: Resource = {
      ...input,
      id: existing?.id ?? newId(),
      version: (existing?.version ?? 0) + 1,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await db.resources.put(record)
    set((s) => ({ resources: [...s.resources.filter((r) => r.id !== record.id), record] }))
    return record
  },

  async update(id, changes) {
    const r = get().resources.find((x) => x.id === id)
    if (!r) return
    const next = { ...r, ...changes, updatedAt: new Date().toISOString() }
    await db.resources.put(next)
    set((s) => ({ resources: s.resources.map((x) => (x.id === id ? next : x)) }))
  },

  async remove(id) {
    const r = get().resources.find((x) => x.id === id)
    const c = r?.content as ResourceContent | undefined
    const versions = await db.resourceVersions.where('resourceId').equals(id).toArray()
    const fileIds = [c, ...versions.map((v) => v.content as ResourceContent)]
      .flatMap((x) => (x?.kind === 'imported' ? [x.fileId, x.thumbnailFileId] : []))
      .filter((x): x is string => Boolean(x))
    await db.transaction('rw', [db.resources, db.resourceVersions, db.files, db.lessons], async () => {
      await db.resources.delete(id)
      await db.resourceVersions.bulkDelete(versions.map((v) => v.id))
      await db.files.bulkDelete(fileIds)
      // Unlink it from any lessons.
      await db.lessons.toCollection().modify((l) => {
        l.resourceIds = l.resourceIds.filter((x) => x !== id)
      })
    })
    set((s) => ({ resources: s.resources.filter((x) => x.id !== id) }))
  },

  async versions(id) {
    return (await db.resourceVersions.where('resourceId').equals(id).toArray()).sort((a, b) => b.version - a.version)
  },

  async restoreVersion(v) {
    const r = get().resources.find((x) => x.id === v.resourceId)
    if (!r) return
    await keepVersion(r)
    const next: Resource = { ...r, title: v.title, content: v.content, version: r.version + 1, updatedAt: new Date().toISOString() }
    await db.resources.put(next)
    set((s) => ({ resources: s.resources.map((x) => (x.id === r.id ? next : x)) }))
  },
}))

/** All the searchable text of a resource. */
export function resourceText(r: Resource): string {
  const c = r.content as ResourceContent | undefined
  const body =
    c?.kind === 'imported'
      ? c.pages.join(' ')
      : c?.kind === 'made'
        ? [
            ...(c.slides ?? []).flatMap((s) => [s.title, ...s.blocks.map(blockText)]),
            ...(c.sheet ? [c.sheet.title, ...c.sheet.sections.flatMap((s) => [s.heading, ...s.blocks.map(blockText)])] : []),
          ].join(' ')
        : ''
  return [r.title, r.topic, r.tags.join(' '), r.specPointIds.map((id) => id.split(':').pop()).join(' '), r.sourceFileName ?? '', body].join(' ').toLowerCase()
}

export interface LibraryFilter {
  query: string
  type?: Resource['type'] | ''
  classId?: string
  favourites?: boolean
}

/** Every word must appear somewhere (title, tags, topic or the text inside). */
export function searchResources(resources: Resource[], f: LibraryFilter): Resource[] {
  const words = f.query.toLowerCase().split(/\s+/).filter(Boolean)
  return resources
    .filter((r) => !f.type || r.type === f.type)
    .filter((r) => !f.classId || r.classIds.includes(f.classId))
    .filter((r) => !f.favourites || r.favourite)
    .filter((r) => {
      if (!words.length) return true
      const text = resourceText(r)
      return words.every((w) => text.includes(w))
    })
    .sort((a, b) => Number(Boolean(b.favourite)) - Number(Boolean(a.favourite)) || b.updatedAt.localeCompare(a.updatedAt))
}

/** Resources with the same title (ignoring case and spaces): possible duplicates to tidy. */
export function possibleDuplicates(resources: Resource[]): Resource[][] {
  const groups = new Map<string, Resource[]>()
  for (const r of resources) {
    const k = r.title.toLowerCase().replace(/[^a-z0-9]/g, '')
    groups.set(k, [...(groups.get(k) ?? []), r])
  }
  return [...groups.values()].filter((g) => g.length > 1)
}

export function isMade(r: Resource): r is Resource & { content: MadeContent } {
  return (r.content as ResourceContent)?.kind === 'made'
}

export const TYPE_LABELS: Record<Resource['type'], string> = {
  slides: 'Slides',
  worksheet: 'Worksheet',
  feedback: 'Whole-class feedback',
  emergency: 'Emergency lesson',
  other: 'Document',
}
