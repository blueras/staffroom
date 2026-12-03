import { useState } from 'react'
import { go, useHashParams } from '../../app/useHashRoute'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { formatShortDay } from '../../ui/dates'
import { parseISODate, today } from '../planner/dates'
import { usePlannerStore } from '../planner/plannerStore'
import { specLabel, useSpecStore } from '../specs/specStore'
import { analyse, band, BAND_LABEL } from './analysis'
import { AnalysisView } from './AnalysisView'
import { useAssessStore } from './assessStore'
import { summarisePaste, type PasteSummary } from './paste'
import { SKILLS, type Assessment, type AssessmentQuestion, type Skill } from './types'
import styles from './Assess.module.css'

export function AssessPage() {
  const params = useHashParams()
  const loaded = useAssessStore((s) => s.loaded)
  if (!loaded) return <p role="status">Loading…</p>
  const edit = params.get('edit')
  const enter = params.get('enter')
  const result = params.get('result')
  if (edit) return <AssessmentEditor key={edit} id={edit === 'new' ? undefined : edit} />
  if (enter) return <ResultsEntry key={enter} assessmentId={enter} />
  if (result) return <AnalysisView key={result} resultId={result} />
  return <AssessList />
}

function AssessList() {
  const { assessments, results } = useAssessStore()
  const classes = usePlannerStore((s) => s.classes)
  const specs = useSpecStore((s) => s.specs)
  const sorted = [...assessments].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return (
    <section className={styles.page} aria-labelledby="assess-heading">
      <PageHeading>
        <span id="assess-heading">Assessments</span>
      </PageHeading>
      <p className={ui.muted}>
        Map each test to the spec points and skills it checks, add the class’s results, and see what went well, what
        didn’t, and what to do next. Class averages only: never individual pupils.
      </p>
      <div className={ui.row}>
        <button type="button" className={ui.primary} onClick={() => go('assess', { edit: 'new' })}>
          + New test
        </button>
        <button type="button" className={ui.secondary} onClick={() => go('report')}>
          Make a report for a meeting
        </button>
      </div>
      {sorted.length === 0 ? (
        <p className={ui.muted}>No tests yet. Start with “New test”: type in each question’s marks and spec points once, then reuse it every year.</p>
      ) : (
        <ul className={styles.list}>
          {sorted.map((a) => {
            const rs = results.filter((r) => r.assessmentId === a.id).sort((x, y) => y.date.localeCompare(x.date))
            const spec = specs.find((s) => s.id === a.specId)
            const max = a.questions.reduce((t, q) => t + q.maxMarks, 0)
            return (
              <li key={a.id} className={ui.card}>
                <div className={styles.listHead}>
                  <div>
                    <h2 className={ui.cardHeading}>{a.title}</h2>
                    <p className={ui.hint}>
                      {a.questions.length} questions · {max} marks{spec && ` · ${specLabel(spec)}`}
                    </p>
                  </div>
                  <div className={ui.row}>
                    <button type="button" className={ui.primary} onClick={() => go('assess', { enter: a.id })}>
                      Add class results
                    </button>
                    <button type="button" className={ui.secondary} onClick={() => go('assess', { edit: a.id })}>
                      Edit questions
                    </button>
                  </div>
                </div>
                {rs.length > 0 && (
                  <ul className={ui.plainList}>
                    {rs.map((r) => {
                      const pct = analyse(a, r).overall
                      return (
                        <li key={r.id} className={styles.resultRow}>
                          <strong>{classes.find((c) => c.id === r.classId)?.code ?? 'Class'}</strong>
                          <span>{formatShortDay(parseISODate(r.date))}</span>
                          <span>
                            {Math.round(pct)}% · {BAND_LABEL[band(pct)]}
                          </span>
                          <button type="button" className={ui.quiet} onClick={() => go('assess', { result: r.id })}>
                            See analysis
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

const newQuestion = (n: number, skill: Skill = 'recall'): AssessmentQuestion => ({ id: crypto.randomUUID(), label: String(n), maxMarks: 1, specRefs: [], skill })

function AssessmentEditor({ id }: { id?: string }) {
  const existing = useAssessStore((s) => s.assessments.find((a) => a.id === id))
  const { saveAssessment, removeAssessment } = useAssessStore()
  const specs = useSpecStore((s) => s.specs)
  const [title, setTitle] = useState(existing?.title ?? '')
  const [specId, setSpecId] = useState(existing?.specId ?? specs[0]?.id ?? '')
  const [qs, setQs] = useState<AssessmentQuestion[]>(existing?.questions ?? [newQuestion(1)])
  const [refText, setRefText] = useState<Record<string, string>>(() => Object.fromEntries((existing?.questions ?? []).map((q) => [q.id, q.specRefs.join(', ')])))
  const [error, setError] = useState('')
  const spec = specs.find((s) => s.id === specId)
  const refsKnown = new Set(spec?.points.map((p) => p.ref))

  const setQ = (i: number, changes: Partial<AssessmentQuestion>) => setQs(qs.map((q, j) => (j === i ? { ...q, ...changes } : q)))
  const parseRefs = (t: string) => t.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean)
  const total = qs.reduce((t, q) => t + (q.maxMarks || 0), 0)

  async function save() {
    if (!title.trim()) {
      setError('! Give the test a name.')
      return
    }
    const questions = qs.map((q) => ({ ...q, specRefs: parseRefs(refText[q.id] ?? '') }))
    const a = await saveAssessment({ id: existing?.id, title: title.trim(), specId: specId || undefined, questions })
    go('assess', { enter: a.id })
  }

  return (
    <section className={styles.page} aria-labelledby="edit-heading">
      <PageHeading>
        <span id="edit-heading">{existing ? 'Edit test' : 'New test'}</span>
      </PageHeading>
      <div className={ui.card}>
        <div className={styles.row}>
          <label className={ui.field}>
            <span>Test name</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Year 10 mock, paper 1" />
          </label>
          <label className={ui.field}>
            <span>Specification</span>
            <select value={specId} onChange={(e) => setSpecId(e.target.value)}>
              <option value="">None</option>
              {specs.map((s) => (
                <option key={s.id} value={s.id}>
                  {specLabel(s)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!specs.length && <p className={ui.hint}>Tip: add your specification in Curriculum first, so you can say which spec points each question tests.</p>}

        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <caption className={ui.visuallyHidden}>Questions</caption>
            <thead>
              <tr>
                <th scope="col">Question</th>
                <th scope="col">Marks</th>
                <th scope="col">Spec points it tests</th>
                <th scope="col">Skill</th>
                <th scope="col">
                  <span className={ui.visuallyHidden}>Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {qs.map((q, i) => {
                const unknown = parseRefs(refText[q.id] ?? '').filter((r) => spec && !refsKnown.has(r))
                return (
                  <tr key={q.id}>
                    <td>
                      <input aria-label={`Question ${i + 1} label`} value={q.label} onChange={(e) => setQ(i, { label: e.target.value })} size={5} />
                    </td>
                    <td>
                      <input aria-label={`Marks for question ${q.label}`} type="number" min={1} max={100} value={q.maxMarks} onChange={(e) => setQ(i, { maxMarks: Number(e.target.value) || 1 })} size={4} />
                    </td>
                    <td>
                      <input
                        aria-label={`Spec points for question ${q.label}`}
                        value={refText[q.id] ?? ''}
                        onChange={(e) => setRefText({ ...refText, [q.id]: e.target.value })}
                        placeholder="e.g. 1.2.1, 1.2.3"
                        list="spec-refs"
                      />
                      {unknown.length > 0 && <span className={styles.warnSmall}>! Not in this spec: {unknown.join(', ')}</span>}
                    </td>
                    <td>
                      <select aria-label={`Skill for question ${q.label}`} value={q.skill} onChange={(e) => setQ(i, { skill: e.target.value as Skill })}>
                        {SKILLS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button type="button" className={ui.quiet} aria-label={`Remove question ${q.label}`} onClick={() => setQs(qs.filter((_, j) => j !== i))}>
                        Remove
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {spec && (
            <datalist id="spec-refs">
              {spec.points.map((p) => (
                <option key={p.ref} value={p.ref}>
                  {p.title.slice(0, 80)}
                </option>
              ))}
            </datalist>
          )}
        </div>
        <div className={ui.row}>
          <button type="button" className={ui.secondary} onClick={() => setQs([...qs, newQuestion(qs.length + 1, qs.at(-1)?.skill)])}>
            + Add a question
          </button>
          <button type="button" className={ui.quiet} onClick={() => setQs([...qs, ...Array.from({ length: 5 }, (_, k) => newQuestion(qs.length + k + 1, qs.at(-1)?.skill))])}>
            + Add 5 more
          </button>
          <span className={ui.hint}>Total: {total} marks</span>
        </div>
        {error && <p className={ui.issue}>{error}</p>}
        <div className={ui.row}>
          <button type="button" className={ui.primary} onClick={() => void save()}>
            Save and add results
          </button>
          <button type="button" className={ui.quiet} onClick={() => go('assess')}>
            Cancel
          </button>
          {existing && (
            <button type="button" className={ui.danger} onClick={() => {
              if (window.confirm(`Delete “${existing.title}” and all its class results?`)) void removeAssessment(existing.id).then(() => go('assess'))
            }}>
              Delete test
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

function ResultsEntry({ assessmentId }: { assessmentId: string }) {
  const a = useAssessStore((s) => s.assessments.find((x) => x.id === assessmentId)) as Assessment | undefined
  const saveResult = useAssessStore((s) => s.saveResult)
  const classes = usePlannerStore((s) => s.classes)
  const [classId, setClassId] = useState(classes[0]?.id ?? '')
  const [date, setDate] = useState(today())
  const [mode, setMode] = useState<'type' | 'paste'>('type')
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [asPercent, setAsPercent] = useState(false)
  const [sat, setSat] = useState('')
  const [summary, setSummary] = useState<PasteSummary | null>(null)
  const [pasteText, setPasteText] = useState('')
  const [error, setError] = useState('')

  if (!a) return <p className={ui.issue}>! That test isn’t here any more.</p>

  function readPaste() {
    const s = summarisePaste(pasteText)
    // Forget the pasted rows straight away: only the averages are kept.
    setPasteText('')
    if (!s) {
      setError('! No marks found. Copy the marks columns from your spreadsheet (one row per pupil, one column per question), without names.')
      return
    }
    setError('')
    setSummary(s)
    setSat(String(s.rows))
  }

  async function save() {
    if (!classId) {
      setError('! Choose a class first (add classes in Timetable).')
      return
    }
    const averages: Record<string, number> = {}
    a!.questions.forEach((q, i) => {
      if (mode === 'paste') {
        if (summary && i < summary.averages.length) averages[q.id] = summary.averages[i]
      } else {
        const v = Number(typed[q.id])
        if (typed[q.id] !== undefined && typed[q.id] !== '' && Number.isFinite(v)) averages[q.id] = asPercent ? (v / 100) * q.maxMarks : v
      }
    })
    if (!Object.keys(averages).length) {
      setError('! Enter at least one question’s result.')
      return
    }
    const r = await saveResult({ assessmentId: a!.id, classId, date, averages, sat: Number(sat) || undefined, method: mode === 'paste' ? 'pasted' : 'averages' })
    go('assess', { result: r.id })
  }

  return (
    <section className={styles.page} aria-labelledby="enter-heading">
      <PageHeading>
        <span id="enter-heading">Class results: {a.title}</span>
      </PageHeading>
      <div className={ui.card}>
        <div className={styles.row}>
          <label className={ui.field}>
            <span>Class</span>
            <select value={classId} onChange={(e) => setClassId(e.target.value)}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </select>
          </label>
          <label className={ui.field}>
            <span>Date they sat it</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label className={ui.field}>
            <span>How many sat it (optional)</span>
            <input type="number" min={1} max={60} value={sat} onChange={(e) => setSat(e.target.value)} />
          </label>
        </div>

        <div className={ui.row} role="group" aria-label="How to enter results">
          <button type="button" className={ui.chip} aria-pressed={mode === 'type'} onClick={() => setMode('type')}>
            Type class averages
          </button>
          <button type="button" className={ui.chip} aria-pressed={mode === 'paste'} onClick={() => setMode('paste')}>
            Paste marks from a spreadsheet
          </button>
        </div>

        {mode === 'type' ? (
          <>
            <label className={ui.check}>
              <input type="checkbox" checked={asPercent} onChange={(e) => setAsPercent(e.target.checked)} />
              I’m typing percentages (not average marks)
            </label>
            <div className={styles.typedGrid}>
              {a.questions.map((q) => (
                <label key={q.id} className={ui.field}>
                  <span>
                    Q{q.label} <span className={ui.hint}>({asPercent ? '%' : `out of ${q.maxMarks}`})</span>
                  </span>
                  <input type="number" min={0} max={asPercent ? 100 : q.maxMarks} step="0.1" value={typed[q.id] ?? ''} onChange={(e) => setTyped({ ...typed, [q.id]: e.target.value })} />
                </label>
              ))}
            </div>
          </>
        ) : (
          <>
            <p className={ui.issue}>
              ! Take names out first if you can. Staffroom ignores any column of words anyway, works out the class
              averages straight away, and forgets the individual marks: they are never saved.
            </p>
            <label className={ui.field}>
              <span>Paste the marks (one row per pupil, one column per question, in question order)</span>
              <textarea rows={8} value={pasteText} onChange={(e) => setPasteText(e.target.value)} />
            </label>
            <div className={ui.row}>
              <button type="button" className={ui.secondary} disabled={!pasteText.trim()} onClick={readPaste}>
                Work out the averages
              </button>
            </div>
            {summary && (
              <div className={ui.form} role="status">
                <p className={ui.ok}>
                  ✓ Read {summary.rows} rows{summary.ignoredColumns ? `, ignored ${summary.ignoredColumns} column(s) of words` : ''}. The individual marks have been forgotten.
                </p>
                {summary.averages.length !== a.questions.length && (
                  <p className={ui.issue}>
                    ! Found {summary.averages.length} marks columns but the test has {a.questions.length} questions. They’re matched in order: check below.
                  </p>
                )}
                <ul className={styles.avgList}>
                  {a.questions.map((q, i) => (
                    <li key={q.id}>
                      Q{q.label}: {i < summary.averages.length ? `${summary.averages[i]} / ${q.maxMarks}` : 'no column'}
                      {summary.headers?.[i] && <span className={ui.hint}> (from “{summary.headers[i]}”)</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
        {error && <p className={ui.issue}>{error}</p>}
        <div className={ui.row}>
          <button type="button" className={ui.primary} onClick={() => void save()}>
            Save and see the analysis
          </button>
          <button type="button" className={ui.quiet} onClick={() => go('assess')}>
            Cancel
          </button>
        </div>
      </div>
    </section>
  )
}
