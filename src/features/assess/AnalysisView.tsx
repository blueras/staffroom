import { useState } from 'react'
import { AiDraftLabel } from '../../ai/AiDraftLabel'
import { hasUsableAi, useAiStore } from '../../ai/aiStore'
import { AiError } from '../../ai/generate'
import { go } from '../../app/useHashRoute'
import { BarChart } from '../../ui/BarChart'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { formatShortDay } from '../../ui/dates'
import { parseISODate } from '../planner/dates'
import { usePlannerStore } from '../planner/plannerStore'
import { specLabel, useSpecStore } from '../specs/specStore'
import { adviseWithAi, type StrategyAdvice } from './ai'
import { analyse, band, BAND_LABEL, extremes, previousFor, trend, type Analysis } from './analysis'
import { useAssessStore } from './assessStore'
import { strategiesFor } from './strategies'
import { SKILLS, type Assessment, type Skill } from './types'
import styles from './Assess.module.css'

const skillLabel = (k: string) => SKILLS.find((s) => s.id === k)?.label ?? k

/** The skill most used by questions testing this spec point. */
function mainSkill(a: Assessment, ref: string): Skill {
  const counts = new Map<Skill, number>()
  for (const q of a.questions) if (q.specRefs.includes(ref)) counts.set(q.skill, (counts.get(q.skill) ?? 0) + q.maxMarks)
  return [...counts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0] ?? 'understanding'
}


export function AnalysisView({ resultId }: { resultId: string }) {
  const { results, assessments, removeResult } = useAssessStore()
  const classes = usePlannerStore((s) => s.classes)
  const specs = useSpecStore((s) => s.specs)
  const providers = useAiStore((s) => s.providers)
  const [advice, setAdvice] = useState<{ value: StrategyAdvice; provider: string; approved: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const r = results.find((x) => x.id === resultId)
  const a = r && assessments.find((x) => x.id === r.assessmentId)
  if (!r || !a) return <p className={ui.issue}>! Those results aren’t here any more.</p>

  const spec = specs.find((s) => s.id === a.specId)
  const title = (ref: string) => spec?.points.find((p) => p.ref === ref)?.title ?? ''
  const x: Analysis = analyse(a, r, title)
  const prev = previousFor(r, results, assessments)
  const change = prev ? trend(x, analyse(prev.a, prev.r, title)) : new Map<string, number>()
  const overallChange = prev ? Math.round((x.overall - analyse(prev.a, prev.r).overall) * 10) / 10 : undefined
  const cls = classes.find((c) => c.id === r.classId)
  const points = extremes(x.bySpecPoint)
  const weakRefs = x.bySpecPoint.filter((p) => band(p.percent) !== 'secure').sort((p, q) => p.percent - q.percent).slice(0, 4)

  async function askForAdvice() {
    setBusy(true)
    setError('')
    try {
      const d = await adviseWithAi(spec ? specLabel(spec) : '', a!.title, x)
      setAdvice({ value: d.value, provider: d.provider, approved: false })
    } catch (e) {
      setError(`! ${e instanceof AiError ? e.message : 'The AI didn’t answer.'} The built-in strategies above still apply.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={styles.page} aria-labelledby="analysis-heading">
      <PageHeading>
        <span id="analysis-heading">
          {cls?.code ?? 'Class'}: {a.title}
        </span>
      </PageHeading>
      <p className={ui.hint}>
        Sat {formatShortDay(parseISODate(r.date))}
        {r.sat ? ` by ${r.sat} pupils` : ''} · class averages only
        {spec && ` · ${specLabel(spec)}`}
      </p>

      <div className={styles.summaryRow}>
        <div className={styles.big}>
          <span className={styles.bigNumber}>{Math.round(x.overall)}%</span>
          <span>{BAND_LABEL[band(x.overall)]} overall</span>
          {overallChange !== undefined && (
            <span className={ui.hint}>
              {overallChange >= 0 ? '▲' : '▼'} {Math.abs(overallChange)} points since {formatShortDay(parseISODate(prev!.r.date))}
            </span>
          )}
        </div>
        <div className={ui.card}>
          <h2 className={ui.subheading}>Strongest</h2>
          <ul className={ui.plainList}>
            {points.strongest.map((p) => (
              <li key={p.key}>
                ✓ <strong>{p.key}</strong> {p.label} ({Math.round(p.percent)}%)
              </li>
            ))}
          </ul>
        </div>
        <div className={ui.card}>
          <h2 className={ui.subheading}>Biggest gaps</h2>
          <ul className={ui.plainList}>
            {points.weakest.map((p) => (
              <li key={p.key}>
                ! <strong>{p.key}</strong> {p.label} ({Math.round(p.percent)}%)
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className={styles.charts}>
        <div className={ui.card}>
          <BarChart title="By spec point" labels={x.bySpecPoint.map((p) => `${p.key}${change.has(p.key) ? ` (${change.get(p.key)! >= 0 ? '+' : ''}${change.get(p.key)})` : ''}`)} values={x.bySpecPoint.map((p) => p.percent)} />
          {change.size > 0 && <p className={ui.hint}>Numbers in brackets: change since the class’s last result on these points.</p>}
        </div>
        <div className={ui.card}>
          <BarChart title="By skill" labels={x.bySkill.map((s) => skillLabel(s.key))} values={x.bySkill.map((s) => s.percent)} />
        </div>
      </div>

      <div className={ui.card}>
        <h2 className={ui.cardHeading}>Question by question</h2>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Question</th>
                <th scope="col">Tests</th>
                <th scope="col">Skill</th>
                <th scope="col">Class average</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {x.byQuestion.map((qb) => {
                const q = a.questions.find((y) => y.id === qb.key)!
                const b = band(qb.percent)
                return (
                  <tr key={q.id} className={styles[`row_${b}`]}>
                    <td>{q.label}</td>
                    <td>{q.specRefs.join(', ') || '—'}</td>
                    <td>{skillLabel(q.skill)}</td>
                    <td>
                      {qb.marks} / {q.maxMarks} ({Math.round(qb.percent)}%)
                    </td>
                    <td className={styles[`band_${b}`]}>{BAND_LABEL[b]}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className={ui.card}>
        <h2 className={ui.cardHeading}>What to do next</h2>
        {weakRefs.length === 0 ? (
          <p className={ui.ok}>✓ Every spec point is secure. Keep up occasional retrieval and add stretch questions.</p>
        ) : (
          <ul className={styles.strategyList}>
            {weakRefs.map((p) => {
              const skill = mainSkill(a, p.key)
              return (
                <li key={p.key}>
                  <strong>
                    {p.key} {p.label}: {Math.round(p.percent)}% ({BAND_LABEL[band(p.percent)]}, mostly {skillLabel(skill).toLowerCase()})
                  </strong>
                  <ul>
                    {strategiesFor(skill, band(p.percent)).map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </li>
              )
            })}
          </ul>
        )}
        <div className={ui.row}>
          {hasUsableAi(providers) ? (
            <button type="button" className={ui.secondary} disabled={busy} onClick={() => void askForAdvice()}>
              {busy ? 'Asking AI…' : 'Tailor strategies to these results with AI'}
            </button>
          ) : (
            <span className={ui.hint}>Tailored AI strategies: needs internet and an AI key (Settings → AI helpers).</span>
          )}
        </div>
        <p className={ui.hint}>AI only sees the spec wording and the class percentages: never names or class codes.</p>
        {error && <p className={ui.issue}>{error}</p>}
        {advice && (
          <div className={ui.form}>
            {!advice.approved && <AiDraftLabel provider={advice.provider} onApprove={() => setAdvice({ ...advice, approved: true })} />}
            <p className={ui.text}>{advice.value.summary}</p>
            {advice.value.priorities.map((pr) => (
              <div key={pr.focus} className={styles.priority}>
                <h3 className={ui.subheading}>{pr.focus}</h3>
                <p className={ui.muted}>{pr.why}</p>
                <ul>
                  {pr.strategies.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
                <p className={ui.text}>
                  <strong>Try:</strong> {pr.activity}
                </p>
              </div>
            ))}
            {advice.value.quickWins.length > 0 && (
              <>
                <h3 className={ui.subheading}>Quick wins for next lesson</h3>
                <ul>
                  {advice.value.quickWins.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>

      <div className={ui.card}>
        <h2 className={ui.cardHeading}>Make the follow-up</h2>
        <div className={ui.row}>
          {spec && weakRefs.length > 0 && (
            <>
              <button type="button" className={ui.primary} onClick={() => go('create', { spec: spec.id, points: weakRefs.map((p) => p.key).join(','), classId: r.classId, kind: 'lesson' })}>
                Reteach lesson for the gaps
              </button>
              <button type="button" className={ui.secondary} onClick={() => go('create', { spec: spec.id, points: weakRefs.map((p) => p.key).join(','), classId: r.classId, kind: 'starter' })}>
                Retrieval starter
              </button>
            </>
          )}
          <button
            type="button"
            className={ui.secondary}
            onClick={() =>
              go('feedback', {
                classId: r.classId,
                assessment: a.title,
                topic: spec ? specLabel(spec) : '',
                gaps: weakRefs.map((p) => `${p.key} ${p.label}`).join('|'),
              })
            }
          >
            Whole-class feedback
          </button>
          <button type="button" className={ui.secondary} onClick={() => go('report', { classId: r.classId })}>
            Add to a meeting report
          </button>
        </div>
      </div>

      <div className={ui.row}>
        <button type="button" className={ui.quiet} onClick={() => go('assess')}>
          ‹ All assessments
        </button>
        <button type="button" className={ui.quiet} onClick={() => go('assess', { enter: a.id })}>
          Add another class
        </button>
        <button type="button" className={ui.danger} onClick={() => {
          if (window.confirm('Delete these results?')) void removeResult(r.id).then(() => go('assess'))
        }}>
          Delete these results
        </button>
      </div>
    </section>
  )
}
