import { useEffect, useState } from 'react'
import { go } from '../../app/useHashRoute'
import type { ImportedContent, ResourceContent } from '../../data/content'
import { db } from '../../data/db'
import type { Resource, ResourceVersion } from '../../data/types'
import { ExportButtons } from '../../export/ExportButtons'
import { downloadBlob } from '../../export/common'
import { SheetView, SlideView, Themed } from '../../ui/ContentViews'
import { Dialog } from '../../ui/Dialog'
import ui from '../../ui/controls.module.css'
import { formatWhen } from '../../ui/dates'
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'
import { allThemes, resourceTheme, useThemeStore } from '../themes/themeStore'
import { AiDraftLabel } from '../../ai/AiDraftLabel'
import { isMade, TYPE_LABELS, useLibraryStore } from './libraryStore'
import styles from './Library.module.css'

export function ResourceDetail({ resource: r, onClose }: { resource: Resource; onClose: () => void }) {
  const { update, remove, versions, restoreVersion } = useLibraryStore()
  const classes = usePlannerStore((s) => s.classes)
  const defaultTheme = useSettingsStore((s) => s.settings.defaultResourceThemeId)
  const { customThemes, extraFonts } = useThemeStore()
  const [title, setTitle] = useState(r.title)
  const [topic, setTopic] = useState(r.topic)
  const [tags, setTags] = useState(r.tags.join(', '))
  const [history, setHistory] = useState<ResourceVersion[]>([])
  const [page, setPage] = useState(0)

  useEffect(() => {
    void versions(r.id).then(setHistory)
  }, [r.id, r.version, versions])

  const classTheme = classes.find((c) => r.classIds.includes(c.id))?.resourceThemeId
  const theme = resourceTheme(r.themeId, classTheme, defaultTheme, customThemes)
  const content = r.content as ResourceContent

  const saveText = () =>
    void update(r.id, {
      title: title.trim() || r.title,
      topic: topic.trim(),
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
    })

  async function downloadOriginal(c: ImportedContent) {
    const f = await db.files.get(c.fileId)
    if (f) downloadBlob(f.blob, r.sourceFileName ?? f.name)
  }

  return (
    <Dialog title={r.title} open onClose={onClose} wide>
      <div className={styles.detail}>
        <p className={ui.hint}>
          {TYPE_LABELS[r.type]} · version {r.version} · changed {formatWhen(r.updatedAt)}
          {r.sourceFileName && ` · from ${r.sourceFileName}`}
        </p>
        {r.aiDraft && <AiDraftLabel onApprove={() => void update(r.id, { aiDraft: false })} />}

        <label className={ui.field}>
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={saveText} />
        </label>
        <label className={ui.field}>
          <span>Topic</span>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} onBlur={saveText} />
        </label>
        <label className={ui.field}>
          <span>Tags</span>
          <span className={ui.hint}>Separate with commas.</span>
          <input value={tags} onChange={(e) => setTags(e.target.value)} onBlur={saveText} />
        </label>
        {classes.length > 0 && (
          <fieldset className={styles.classes}>
            <legend>Classes</legend>
            {classes.map((c) => (
              <label key={c.id} className={ui.check}>
                <input
                  type="checkbox"
                  checked={r.classIds.includes(c.id)}
                  onChange={(e) =>
                    void update(r.id, { classIds: e.target.checked ? [...r.classIds, c.id] : r.classIds.filter((x) => x !== c.id) })
                  }
                />
                {c.code}
              </label>
            ))}
          </fieldset>
        )}
        {r.specPointIds.length > 0 ? (
          <p className={ui.hint}>Spec points: {r.specPointIds.map((id) => id.split(':').pop()).join(', ')}</p>
        ) : (
          <p className={ui.hint}>No spec points linked. Resources made with “Create from spec” are linked automatically.</p>
        )}

        {isMade(r) && (
          <>
            <label className={ui.field}>
              <span>Theme for this resource</span>
              <select value={r.themeId} onChange={(e) => void update(r.id, { themeId: e.target.value })}>
                <option value="">Class or default theme ({theme.name})</option>
                {allThemes(customThemes).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <Themed theme={theme} extraFonts={extraFonts} className={styles.preview}>
              {r.content.sheet && <SheetView sheet={r.content.sheet} />}
              {r.content.slides?.map((s, i) => (
                <SlideView key={i} slide={s} number={i + 1} revealed />
              ))}
            </Themed>
            <ExportButtons title={r.title} theme={theme} slides={r.content.slides} sheet={r.content.sheet} />
            {r.content.slides && r.content.slides.length > 0 && (
              <div className={ui.row}>
                {r.type === 'feedback' && (
                  <button type="button" className={ui.secondary} onClick={() => go('feedback', { id: r.id })}>
                    Edit feedback
                  </button>
                )}
                <button type="button" className={ui.primary} onClick={() => go('present', { id: r.id })}>
                  Present on the board
                </button>
              </div>
            )}
          </>
        )}

        {content?.kind === 'imported' && (
          <>
            {content.pages.length > 0 && (
              <div className={styles.pageText}>
                <div className={ui.row}>
                  <strong>
                    {r.type === 'slides' ? 'Slide' : 'Page'} {page + 1} of {content.pages.length}
                  </strong>
                  <button type="button" className={ui.quiet} disabled={page === 0} onClick={() => setPage(page - 1)}>
                    ‹ Previous
                  </button>
                  <button type="button" className={ui.quiet} disabled={page >= content.pages.length - 1} onClick={() => setPage(page + 1)}>
                    Next ›
                  </button>
                </div>
                <pre className={styles.text}>{content.pages[page] || '(no text on this one)'}</pre>
              </div>
            )}
            <div className={ui.row}>
              <button type="button" className={ui.secondary} onClick={() => void downloadOriginal(content)}>
                Open the original file
              </button>
              {r.type === 'slides' && (
                <button type="button" className={ui.secondary} onClick={() => go('present', { id: r.id })}>
                  Present the text on the board
                </button>
              )}
            </div>
          </>
        )}

        {history.length > 0 && (
          <details>
            <summary className={styles.summary}>Earlier versions ({history.length})</summary>
            <ul className={styles.history}>
              {history.map((v) => (
                <li key={v.id}>
                  Version {v.version}, {formatWhen(v.savedAt)}
                  <button
                    type="button"
                    className={ui.quiet}
                    onClick={() => {
                      if (window.confirm(`Go back to version ${v.version}? The current one is kept as an earlier version.`)) void restoreVersion(v)
                    }}
                  >
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}

        <div className={ui.row}>
          <button
            type="button"
            className={ui.danger}
            onClick={() => {
              if (window.confirm(`Delete “${r.title}” from your library? This can’t be undone.`)) void remove(r.id).then(onClose)
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </Dialog>
  )
}
