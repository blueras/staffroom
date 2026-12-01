import { useMemo, useState } from 'react'
import { go, useHashParams } from '../../app/useHashRoute'
import type { ResourceContent } from '../../data/content'
import type { Resource } from '../../data/types'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { useBlobUrl } from '../../ui/useBlobUrl'
import { canPickFolders } from '../../platform/directory'
import { usePlannerStore } from '../planner/plannerStore'
import { collectFromFolder, collectFromInput } from './folderImport'
import { possibleDuplicates, searchResources, TYPE_LABELS, useLibraryStore, type ImportItem, type ImportProgress, type ImportResult } from './libraryStore'
import { ResourceDetail } from './ResourceDetail'
import styles from './Library.module.css'

export function LibraryPage() {
  const params = useHashParams()
  const openId = params.get('id')
  const { resources, importFiles, update } = useLibraryStore()
  const classes = usePlannerStore((s) => s.classes)
  const [query, setQuery] = useState('')
  const [type, setType] = useState<Resource['type'] | ''>('')
  const [classId, setClassId] = useState('')
  const [favourites, setFavourites] = useState(false)
  const [progress, setProgress] = useState<ImportProgress | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  const shown = useMemo(
    () => searchResources(resources, { query, type, classId, favourites }),
    [resources, query, type, classId, favourites],
  )
  const dupes = useMemo(() => possibleDuplicates(resources), [resources])

  async function runImport(items: ImportItem[]) {
    if (!items.length) {
      setResult({ imported: 0, updated: 0, duplicates: [], failed: [] })
      return
    }
    setResult(null)
    setProgress({ done: 0, total: items.length })
    const r = await importFiles(items, setProgress)
    setProgress(null)
    setResult(r)
  }

  async function pickFolder() {
    try {
      const dir = await window.showDirectoryPicker?.({ id: 'staffroom-import', mode: 'read' })
      if (dir) await runImport(await collectFromFolder(dir))
    } catch (e) {
      if ((e as DOMException).name !== 'AbortError') throw e
    }
  }

  const open = openId ? resources.find((r) => r.id === openId) : undefined

  return (
    <section aria-labelledby="library-heading" className={styles.page}>
      <PageHeading>
        <span id="library-heading">Library</span>
      </PageHeading>

      <div className={ui.card}>
        <h2 className={ui.cardHeading}>Bring in your resources</h2>
        <p className={ui.muted}>
          PowerPoint (.pptx), Word (.docx) and PDF files. Staffroom reads the text so you can search it. Files stay on this
          device and in your backups. Folder names become tags.
        </p>
        <div className={ui.row}>
          <label className={ui.secondary}>
            Import files
            <input
              type="file"
              multiple
              accept=".pptx,.docx,.pdf"
              className={ui.visuallyHidden}
              onChange={(e) => {
                const files = [...(e.target.files ?? [])]
                e.target.value = ''
                void runImport(files.map((file) => ({ file })))
              }}
            />
          </label>
          {canPickFolders() ? (
            <button type="button" className={ui.secondary} onClick={() => void pickFolder()}>
              Import a whole folder
            </button>
          ) : (
            <label className={ui.secondary}>
              Import a whole folder
              <input
                type="file"
                className={ui.visuallyHidden}
                webkitdirectory=""
                multiple
                onChange={(e) => {
                  const files = e.target.files
                  e.target.value = ''
                  if (files) void runImport(collectFromInput(files))
                }}
              />
            </label>
          )}
        </div>
        {progress && (
          <div role="status" className={styles.progress}>
            <progress max={progress.total} value={progress.done} />
            <span>
              Importing {Math.min(progress.done + 1, progress.total)} of {progress.total}
              {progress.current && `: ${progress.current}`}
            </span>
          </div>
        )}
        {result && (
          <p role="status" className={result.failed.length ? ui.issue : ui.ok}>
            {result.imported + result.updated === 0 && !result.duplicates.length && !result.failed.length
              ? '! No .pptx, .docx or .pdf files found there.'
              : [
                  `✓ Imported ${result.imported}`,
                  result.updated && `updated ${result.updated} (earlier versions kept)`,
                  result.duplicates.length && `skipped ${result.duplicates.length} already in your library`,
                  result.failed.length && `couldn’t read ${result.failed.length}: ${result.failed.slice(0, 5).join(', ')}`,
                ]
                  .filter(Boolean)
                  .join(', ') + '.'}
          </p>
        )}
      </div>

      <div className={styles.filters}>
        <label className={ui.field}>
          <span>Search</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Title, tag, topic or any words inside" />
        </label>
        <label className={ui.field}>
          <span>Type</span>
          <select value={type} onChange={(e) => setType(e.target.value as Resource['type'] | '')}>
            <option value="">All</option>
            {Object.entries(TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className={ui.field}>
          <span>Class</span>
          <select value={classId} onChange={(e) => setClassId(e.target.value)}>
            <option value="">All</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={ui.chip} aria-pressed={favourites} onClick={() => setFavourites(!favourites)}>
          ★ Favourites
        </button>
      </div>

      {dupes.length > 0 && (
        <p className={ui.hint}>
          Possible duplicates (same title): {dupes.map((g) => `${g[0].title} (${g.length})`).join(', ')}.
        </p>
      )}

      {resources.length === 0 ? (
        <p className={ui.muted}>Your library is empty. Import some files above, or make an emergency lesson or feedback sheet.</p>
      ) : shown.length === 0 ? (
        <p className={ui.muted}>Nothing matches. Try fewer words.</p>
      ) : (
        <ul className={styles.grid}>
          {shown.map((r) => (
            <li key={r.id}>
              <ResourceCard r={r} onFavourite={() => void update(r.id, { favourite: !r.favourite })} />
            </li>
          ))}
        </ul>
      )}

      {open && <ResourceDetail resource={open} onClose={() => go('library')} />}
    </section>
  )
}

function ResourceCard({ r, onFavourite }: { r: Resource; onFavourite: () => void }) {
  const c = r.content as ResourceContent
  const thumb = useBlobUrl(c?.kind === 'imported' ? c.thumbnailFileId : undefined)
  const classes = usePlannerStore((s) => s.classes)
  return (
    <div className={styles.card}>
      <button type="button" className={styles.cardMain} onClick={() => go('library', { id: r.id })}>
        <span className={styles.thumb}>
          {thumb ? <img src={thumb} alt="" /> : <span className={styles.thumbLabel}>{TYPE_LABELS[r.type]}</span>}
        </span>
        <span className={styles.cardTitle}>{r.title}</span>
        <span className={ui.hint}>
          {TYPE_LABELS[r.type]}
          {r.version > 1 && ` · version ${r.version}`}
          {r.classIds.length > 0 && ` · ${r.classIds.map((id) => classes.find((c) => c.id === id)?.code).filter(Boolean).join(', ')}`}
        </span>
        {r.tags.length > 0 && <span className={styles.tags}>{r.tags.join(' · ')}</span>}
        {r.aiDraft && <span className={styles.draft}>! AI draft</span>}
      </button>
      <button
        type="button"
        className={styles.star}
        aria-pressed={Boolean(r.favourite)}
        aria-label={r.favourite ? `Remove ${r.title} from favourites` : `Add ${r.title} to favourites`}
        onClick={onFavourite}
      >
        {r.favourite ? '★' : '☆'}
      </button>
    </div>
  )
}
