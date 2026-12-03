import { useState } from 'react'
import { downloadTextFile } from '../../platform/files'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { extractFile, kindOf } from '../library/extract'
import { parseSpecJson, parseSpecText } from './parse'
import { specLabel, useSpecStore } from './specStore'
import type { Spec, SpecPoint } from './types'
import styles from './Specs.module.css'

interface Draft {
  board: string
  qualification: string
  code: string
  version: string
  points: (SpecPoint & { keep: boolean })[]
}

const emptyDraft: Draft = { board: '', qualification: '', code: '', version: '', points: [] }

export function SpecsPage({ embedded = false }: { embedded?: boolean }) {
  const { specs, add, remove } = useSpecStore()
  const [text, setText] = useState('')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [viewing, setViewing] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function review(points: SpecPoint[], meta: Partial<Draft> = {}) {
    if (!points.length) {
      setMessage({ ok: false, text: '! No numbered points found. Copy the part of the specification that lists the content, with its numbers (like 1.1, 1.2).' })
      return
    }
    setMessage(null)
    setDraft({ ...emptyDraft, ...(draft ?? {}), ...meta, points: points.map((p) => ({ ...p, keep: true })) })
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    try {
      if (file.name.toLowerCase().endsWith('.json')) {
        const s = parseSpecJson(JSON.parse(await file.text()))
        review(s.points, { board: s.board, qualification: s.qualification, code: s.code, version: s.version ?? '' })
      } else if (kindOf(file.name) === 'pdf' || kindOf(file.name) === 'docx') {
        const ex = await extractFile(await file.arrayBuffer(), file.name)
        review(parseSpecText(ex.pages.join('\n')))
      } else {
        setMessage({ ok: false, text: '! Choose the specification as a PDF, a Word file, or a Staffroom spec file (.json).' })
      }
    } catch (e) {
      setMessage({ ok: false, text: `! ${(e as Error).message || 'That file couldn’t be read.'}` })
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!draft) return
    const points = draft.points.filter((p) => p.keep).map(({ keep: _k, ...p }) => p)
    if (!draft.board.trim() || !draft.qualification.trim()) {
      setMessage({ ok: false, text: '! Add the exam board and qualification name first.' })
      return
    }
    const s = await add({ board: draft.board.trim(), qualification: draft.qualification.trim(), code: draft.code.trim(), version: draft.version.trim() || undefined, points })
    setDraft(null)
    setText('')
    setMessage({ ok: true, text: `✓ Saved ${specLabel(s)} with ${points.length} points.` })
  }

  const setPoint = (i: number, changes: Partial<Draft['points'][number]>) =>
    draft && setDraft({ ...draft, points: draft.points.map((p, j) => (j === i ? { ...p, ...changes } : p)) })

  return (
    <section aria-labelledby={embedded ? undefined : 'specs-heading'} aria-label={embedded ? 'Specifications' : undefined} className={styles.page}>
      {!embedded && (
        <PageHeading>
          <span id="specs-heading">Specifications</span>
        </PageHeading>
      )}
      <p className={ui.muted}>
        Add the specifications you teach, copied from the official exam board documents. Staffroom uses their exact words
        and references to make lessons and resources. It never makes spec points up.
      </p>

      <div className={ui.card}>
        <h2 className={ui.cardHeading}>Add a specification</h2>
        <ol className={styles.steps}>
          <li>Download the specification PDF from your exam board’s website.</li>
          <li>Choose it below, or copy the subject content section (with its numbers) and paste it in.</li>
          <li>Check the points Staffroom found, fill in the board and qualification, then save.</li>
        </ol>
        <label className={ui.field}>
          <span>Specification file (PDF, Word, or a shared .json spec file)</span>
          <input type="file" accept=".pdf,.docx,.json" disabled={busy} onChange={(e) => {
            void onFile(e.target.files?.[0])
            e.target.value = ''
          }} />
        </label>
        <label className={ui.field}>
          <span>Or paste the subject content</span>
          <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={'1.1 …\n1.1.1 …\n1.1.2 …'} />
        </label>
        <div className={ui.row}>
          <button type="button" className={ui.secondary} disabled={!text.trim()} onClick={() => review(parseSpecText(text))}>
            Find the points
          </button>
        </div>
        {busy && <p role="status">Reading…</p>}
        {message && <p role="status" className={message.ok ? ui.ok : ui.issue}>{message.text}</p>}

        {draft && (
          <div className={ui.form}>
            <h3 className={ui.subheading}>Check before saving ({draft.points.filter((p) => p.keep).length} points)</h3>
            <div className={styles.meta}>
              <label className={ui.field}>
                <span>Exam board</span>
                <input value={draft.board} onChange={(e) => setDraft({ ...draft, board: e.target.value })} placeholder="e.g. OCR, AQA, Pearson" />
              </label>
              <label className={ui.field}>
                <span>Qualification</span>
                <input value={draft.qualification} onChange={(e) => setDraft({ ...draft, qualification: e.target.value })} placeholder="e.g. GCSE Computer Science" />
              </label>
              <label className={ui.field}>
                <span>Code</span>
                <input value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} placeholder="e.g. J277" />
              </label>
              <label className={ui.field}>
                <span>Version or issue (optional)</span>
                <input value={draft.version} onChange={(e) => setDraft({ ...draft, version: e.target.value })} />
              </label>
            </div>
            <p className={ui.hint}>Untick anything that isn’t a content point (like assessment rules). You can correct the wording too.</p>
            <div className={styles.tableScroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Keep</th>
                    <th scope="col">Ref</th>
                    <th scope="col">Point</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.points.map((p, i) => (
                    <tr key={p.ref} className={p.keep ? undefined : styles.dropped}>
                      <td>
                        <input type="checkbox" aria-label={`Keep ${p.ref}`} checked={p.keep} onChange={(e) => setPoint(i, { keep: e.target.checked })} />
                      </td>
                      <td className={styles.ref} style={{ paddingLeft: `calc(var(--space-2) + ${Math.min(4, p.ref.split(/[.(]/).length - 1)} * 12px)` }}>
                        {p.ref}
                      </td>
                      <td>
                        <textarea aria-label={`Wording of ${p.ref}`} rows={1} value={p.title} onChange={(e) => setPoint(i, { title: e.target.value })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={ui.row}>
              <button type="button" className={ui.primary} onClick={() => void save()}>
                Save specification
              </button>
              <button type="button" className={ui.quiet} onClick={() => setDraft(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      <div className={ui.card}>
        <h2 className={ui.cardHeading}>Your specifications</h2>
        {specs.length === 0 ? (
          <p className={ui.muted}>None yet. Add one above.</p>
        ) : (
          <ul className={ui.plainList}>
            {specs.map((s) => (
              <li key={s.id} className={styles.specRow}>
                <strong>{specLabel(s)}</strong>
                <span className={ui.hint}>
                  {s.points.length} points{s.version && ` · ${s.version}`}
                  {s.source === 'bundled' && ' · built in'}
                </span>
                <div className={ui.row}>
                  <button type="button" className={ui.quiet} aria-expanded={viewing === s.id} onClick={() => setViewing(viewing === s.id ? null : s.id)}>
                    {viewing === s.id ? 'Hide points' : 'Show points'}
                  </button>
                  <a className={ui.secondary} href={`#/curriculum?spec=${encodeURIComponent(s.id)}`}>
                    Explore and make
                  </a>
                  <button type="button" className={ui.quiet} onClick={() => downloadTextFile(`${specLabel(s)}.json`, specFile(s), 'application/json')}>
                    Share as a file
                  </button>
                  {s.source === 'user' && (
                    <button type="button" className={ui.quiet} onClick={() => {
                      if (window.confirm(`Remove ${specLabel(s)}? Resources already made from it are kept.`)) void remove(s.id)
                    }}>
                      Remove
                    </button>
                  )}
                </div>
                {viewing === s.id && (
                  <ul className={styles.points}>
                    {s.points.map((p) => (
                      <li key={p.ref} style={{ paddingLeft: `${Math.min(4, p.ref.split(/[.(]/).length - 1) * 16}px` }}>
                        <strong>{p.ref}</strong> {p.title}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function specFile(s: Spec): string {
  const { source: _s, createdAt: _c, id, ...rest } = s
  return JSON.stringify({ format: 'staffroom-spec', id, ...rest }, null, 2)
}
