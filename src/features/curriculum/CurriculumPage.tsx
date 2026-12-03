import { useState } from 'react'
import { go, useHashParams } from '../../app/useHashRoute'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { formatShortDay } from '../../ui/dates'
import { latestStrength, band, BAND_LABEL } from '../assess/analysis'
import { useAssessStore } from '../assess/assessStore'
import { KINDS } from '../create/make'
import { useLibraryStore } from '../library/libraryStore'
import { parseISODate, today } from '../planner/dates'
import { usePlannerStore } from '../planner/plannerStore'
import { SpecsPage } from '../specs/SpecsPage'
import { specLabel, useSpecStore, withChildren } from '../specs/specStore'
import { coverage, coverageSummary, COVER_LABEL, HALF_TERMS, nextInScheme, suggestScheme } from './coverage'
import styles from './Curriculum.module.css'

type Tab = 'explore' | 'scheme' | 'specs'

export function CurriculumPage() {
  const params = useHashParams()
  const specsLoaded = useSpecStore((s) => s.loaded)
  const specs = useSpecStore((s) => s.specs)
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) || (specs.length ? 'explore' : 'specs'))
  if (!specsLoaded) return <p role="status">Loading…</p>

  return (
    <section className={styles.page} aria-labelledby="curriculum-heading">
      <PageHeading>
        <span id="curriculum-heading">Curriculum</span>
      </PageHeading>
      <p className={ui.muted}>Everything about your specifications in one place: what you’ve taught, what you’ve got, and making what’s missing.</p>
      <div className={ui.row} role="tablist" aria-label="Curriculum">
        {(
          [
            ['explore', 'Explore spec points'],
            ['scheme', 'Scheme of work'],
            ['specs', 'Add or manage specifications'],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={ui.chip} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'specs' ? (
        <SpecsPage embedded />
      ) : !specs.length ? (
        <p className={ui.issue}>
          ! Add a specification first (from the official exam board document).{' '}
          <button type="button" className={ui.quiet} onClick={() => setTab('specs')}>
            Add one
          </button>
        </p>
      ) : tab === 'explore' ? (
        <Explore params={params} />
      ) : (
        <SchemeEditor />
      )}
    </section>
  )
}

function Explore({ params }: { params: URLSearchParams }) {
  const specs = useSpecStore((s) => s.specs)
  const { classes, lessons } = usePlannerStore()
  const resources = useLibraryStore((s) => s.resources)
  const { assessments, results } = useAssessStore()
  const [classId, setClassId] = useState(params.get('classId') ?? '')
  const cls = classes.find((c) => c.id === classId)
  const [specId, setSpecId] = useState(params.get('spec') ?? cls?.specId ?? specs[0].id)
  const spec = specs.find((s) => s.id === specId) ?? specs[0]
  const [filter, setFilter] = useState<'all' | 'none' | 'gaps'>('all')
  const [find, setFind] = useState('')
  const [selected, setSelected] = useState<string[]>(params.get('point') ? [params.get('point')!] : [])

  const cov = coverage(spec, lessons, resources, today(), classId || undefined)
  const sum = coverageSummary(spec, cov)
  const strength = classId ? latestStrength(assessments, results, classId, spec.id) : new Map<string, { percent: number; date: string }>()
  const words = find.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = spec.points.filter((p) => {
    if (words.length && !words.every((w) => `${p.ref} ${p.title}`.toLowerCase().includes(w))) return false
    if (filter === 'none') return cov.get(p.ref)?.status === 'none'
    if (filter === 'gaps') return strength.has(p.ref) && band(strength.get(p.ref)!.percent) !== 'secure'
    return true
  })
  const chosen = withChildren(spec, selected)
  const panelLessons = [...new Map(chosen.flatMap((p) => cov.get(p.ref)?.lessons ?? []).map((l) => [l.id, l])).values()].sort((a, b) => a.date.localeCompare(b.date))
  const panelResources = [...new Map(chosen.flatMap((p) => cov.get(p.ref)?.resources ?? []).map((r) => [r.id, r])).values()]

  return (
    <div className={styles.explore}>
      <div className={ui.card}>
        <div className={styles.filters}>
          <label className={ui.field}>
            <span>Specification</span>
            <select value={spec.id} onChange={(e) => {
              setSpecId(e.target.value)
              setSelected([])
            }}>
              {specs.map((s) => (
                <option key={s.id} value={s.id}>
                  {specLabel(s)}
                </option>
              ))}
            </select>
          </label>
          <label className={ui.field}>
            <span>Class</span>
            <select value={classId} onChange={(e) => {
              setClassId(e.target.value)
              const c = classes.find((x) => x.id === e.target.value)
              if (c?.specId) setSpecId(c.specId)
            }}>
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </select>
          </label>
          <label className={ui.field}>
            <span>Search</span>
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Number or words" />
          </label>
        </div>
        <p className={styles.summary}>
          <strong>
            {sum.taught} of {sum.total}
          </strong>{' '}
          points taught{classId ? ` to ${cls?.code}` : ''} · {sum.planned} planned · {sum.total - sum.taught - sum.planned} not covered yet
        </p>
        <div className={styles.progress} aria-hidden="true">
          <span className={styles.progressTaught} style={{ width: `${(sum.taught / Math.max(1, sum.total)) * 100}%` }} />
          <span className={styles.progressPlanned} style={{ width: `${(sum.planned / Math.max(1, sum.total)) * 100}%` }} />
        </div>
        <div className={ui.row} role="group" aria-label="Show">
          <button type="button" className={ui.chip} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
            All points
          </button>
          <button type="button" className={ui.chip} aria-pressed={filter === 'none'} onClick={() => setFilter('none')}>
            Not covered yet
          </button>
          <button type="button" className={ui.chip} aria-pressed={filter === 'gaps'} disabled={!classId} onClick={() => setFilter('gaps')} title={classId ? undefined : 'Choose a class first'}>
            Gaps from test results
          </button>
        </div>
      </div>

      <div className={styles.layout}>
        <ul className={styles.points} aria-label="Spec points">
          {shown.length === 0 && <li className={ui.muted}>Nothing matches.</li>}
          {shown.map((p) => {
            const c = cov.get(p.ref)!
            const st = strength.get(p.ref)
            const depth = Math.min(4, p.ref.split(/[.(]/).length - 1)
            return (
              <li key={p.ref} className={styles.point} style={{ paddingLeft: `calc(var(--space-2) + ${depth * 16}px)` }}>
                <label className={styles.pointLabel}>
                  <input type="checkbox" checked={selected.includes(p.ref)} onChange={(e) => setSelected(e.target.checked ? [...selected, p.ref] : selected.filter((x) => x !== p.ref))} />
                  <span>
                    <strong>{p.ref}</strong> {p.title}
                  </span>
                </label>
                <span className={styles.badges}>
                  <span className={styles[`cover_${c.status}`]}>{COVER_LABEL[c.status]}</span>
                  {c.resources.length > 0 && <span className={ui.hint}>{c.resources.length} resource{c.resources.length === 1 ? '' : 's'}</span>}
                  {st && (
                    <span className={styles[`band_${band(st.percent)}`]}>
                      {Math.round(st.percent)}% {BAND_LABEL[band(st.percent)]}
                    </span>
                  )}
                </span>
              </li>
            )
          })}
        </ul>

        <aside className={`${ui.card} ${styles.panel}`} aria-label="Selected points">
          {chosen.length === 0 ? (
            <p className={ui.muted}>Tick one or more spec points to see your lessons and resources for them, and to make something new.</p>
          ) : (
            <>
              <h2 className={ui.subheading}>
                {chosen.length} point{chosen.length === 1 ? '' : 's'}: {chosen.slice(0, 4).map((p) => p.ref).join(', ')}
                {chosen.length > 4 && '…'}
              </h2>
              <div>
                <h3 className={styles.panelHeading}>Make</h3>
                <div className={styles.makeGrid}>
                  {KINDS.map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      className={ui.secondary}
                      onClick={() => go('create', { spec: spec.id, points: selected.join(','), classId: classId || undefined, kind: k.id })}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h3 className={styles.panelHeading}>Lessons ({panelLessons.length})</h3>
                {panelLessons.length ? (
                  <ul className={ui.plainList}>
                    {panelLessons.slice(-8).map((l) => (
                      <li key={l.id}>
                        {formatShortDay(parseISODate(l.date))} · {classes.find((c) => c.id === l.classId)?.code ?? ''} · {l.title}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={ui.hint}>None yet. Tag spec points on lessons in the Planner.</p>
                )}
              </div>
              <div>
                <h3 className={styles.panelHeading}>Resources ({panelResources.length})</h3>
                {panelResources.length ? (
                  <ul className={ui.plainList}>
                    {panelResources.map((r) => (
                      <li key={r.id}>
                        <button type="button" className={ui.quiet} onClick={() => go('library', { id: r.id })}>
                          {r.title}
                        </button>
                        {r.aiDraft && <span className={ui.hint}> (AI draft)</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className={ui.hint}>Nothing yet. Make something above.</p>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}

function SchemeEditor() {
  const specs = useSpecStore((s) => s.specs)
  const { classes, lessons } = usePlannerStore()
  const resources = useLibraryStore((s) => s.resources)
  const { schemes, saveScheme } = useAssessStore()
  // Defaults follow the data as it loads, until the user picks something.
  const [pickedClass, setClassId] = useState<string | null>(null)
  const classId = pickedClass ?? classes.find((c) => c.specId)?.id ?? classes[0]?.id ?? ''
  const cls = classes.find((c) => c.id === classId)
  const [specId, setSpecId] = useState(specs[0].id)
  const spec = specs.find((s) => s.id === (cls?.specId ?? specId)) ?? specs[0]
  const scheme = schemes.find((s) => s.classId === classId && s.specId === spec.id)
  const [find, setFind] = useState<Record<string, string>>({})

  if (!classes.length) return <p className={ui.muted}>Add your classes in Timetable first.</p>

  const blocks = scheme?.blocks ?? []
  const assigned = new Set(blocks.flatMap((b) => b.refs))
  const leaves = spec.points.filter((p) => !spec.points.some((x) => x.parentRef === p.ref))
  const unassigned = leaves.filter((p) => !assigned.has(p.ref))
  const cov = coverage(spec, lessons, resources, today(), classId)
  const next = nextInScheme(scheme, cov)
  const save = (b: typeof blocks) => void saveScheme({ id: scheme?.id, classId, specId: spec.id, blocks: b })
  const title = (ref: string) => spec.points.find((p) => p.ref === ref)?.title ?? ''

  return (
    <div className={ui.form}>
      <div className={ui.card}>
        <div className={styles.filters}>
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
          {!cls?.specId && (
            <label className={ui.field}>
              <span>Specification</span>
              <select value={specId} onChange={(e) => setSpecId(e.target.value)}>
                {specs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {specLabel(s)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <p className={ui.muted}>
          Group the spec points into blocks (like half terms) in the order you’ll teach them. When you plan a lesson for {cls?.code}, the
          Planner suggests the next point.
        </p>
        {next && (
          <p className={ui.ok}>
            Next up for {cls?.code}: {next.ref} {title(next.ref)} ({next.block})
          </p>
        )}
        {!blocks.length && (
          <div className={ui.row}>
            <button type="button" className={ui.primary} onClick={() => save(suggestScheme(spec, HALF_TERMS))}>
              Start with six half terms (in spec order)
            </button>
            <button type="button" className={ui.secondary} onClick={() => save([{ id: crypto.randomUUID(), name: 'Block 1', refs: [] }])}>
              Start empty
            </button>
          </div>
        )}
      </div>

      {blocks.map((b, i) => (
        <div key={b.id} className={ui.card}>
          <div className={styles.blockHead}>
            <label className={ui.field}>
              <span className={ui.visuallyHidden}>Block name</span>
              <input value={b.name} onChange={(e) => save(blocks.map((x) => (x.id === b.id ? { ...x, name: e.target.value } : x)))} />
            </label>
            <button type="button" className={ui.quiet} aria-label={`Move ${b.name} up`} disabled={i === 0} onClick={() => {
              const n = [...blocks]
              ;[n[i - 1], n[i]] = [n[i], n[i - 1]]
              save(n)
            }}>
              ↑
            </button>
            <button type="button" className={ui.quiet} aria-label={`Remove ${b.name}`} onClick={() => save(blocks.filter((x) => x.id !== b.id))}>
              Remove block
            </button>
          </div>
          <ol className={styles.blockPoints}>
            {b.refs.map((ref) => (
              <li key={ref}>
                <span className={styles[`cover_${cov.get(ref)?.status ?? 'none'}`]}>{COVER_LABEL[cov.get(ref)?.status ?? 'none']}</span>{' '}
                <strong>{ref}</strong> {title(ref)}{' '}
                <button type="button" className={ui.quiet} aria-label={`Take ${ref} out of ${b.name}`} onClick={() => save(blocks.map((x) => (x.id === b.id ? { ...x, refs: x.refs.filter((r) => r !== ref) } : x)))}>
                  ✕
                </button>
              </li>
            ))}
          </ol>
          <label className={ui.field}>
            <span>Add a spec point to {b.name}</span>
            <input type="search" value={find[b.id] ?? ''} onChange={(e) => setFind({ ...find, [b.id]: e.target.value })} placeholder="Number or words" />
          </label>
          {(find[b.id] ?? '').trim() && (
            <div className={ui.row}>
              {unassigned
                .filter((p) => `${p.ref} ${p.title}`.toLowerCase().includes((find[b.id] ?? '').toLowerCase()))
                .slice(0, 8)
                .map((p) => (
                  <button key={p.ref} type="button" className={ui.chip} onClick={() => {
                    save(blocks.map((x) => (x.id === b.id ? { ...x, refs: [...x.refs, p.ref] } : x)))
                    setFind({ ...find, [b.id]: '' })
                  }}>
                    + {p.ref} {p.title.slice(0, 40)}
                  </button>
                ))}
            </div>
          )}
        </div>
      ))}
      {blocks.length > 0 && (
        <div className={ui.row}>
          <button type="button" className={ui.secondary} onClick={() => save([...blocks, { id: crypto.randomUUID(), name: `Block ${blocks.length + 1}`, refs: [] }])}>
            + Add a block
          </button>
          <span className={ui.hint}>{unassigned.length ? `${unassigned.length} spec points not in any block yet.` : '✓ Every spec point is in a block.'}</span>
        </div>
      )}
    </div>
  )
}
