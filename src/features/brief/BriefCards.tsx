import { weekName } from '../planner/weeks'
import { useEffect, useState } from 'react'
import { go } from '../../app/useHashRoute'
import { getMeta, setMeta } from '../../data/meta'
import ui from '../../ui/controls.module.css'
import { formatDay, formatShortDay } from '../../ui/dates'
import { parseISODate, toISODate } from '../planner/dates'
import { LessonDialog } from '../planner/LessonDialog'
import { usePlannerStore } from '../planner/plannerStore'
import { readiness, READINESS_LABEL, type ScheduleItem } from '../planner/schedule'
import { useSettingsStore } from '../settings/settingsStore'
import { morningBrief, nextSchoolDay, shouldShowCard } from './brief'
import styles from './Brief.module.css'

/** Morning brief and end-of-day wrap-up cards at the top of Today. */
export function BriefCards({ now }: { now: Date }) {
  const settings = useSettingsStore((s) => s.settings)
  const planner = usePlannerStore()
  const [dismissed, setDismissed] = useState<{ morning?: string; wrapUp?: string } | null>(null)

  useEffect(() => {
    void Promise.all([getMeta<string>('briefDismissed'), getMeta<string>('wrapDismissed')]).then(([morning, wrapUp]) =>
      setDismissed({ morning, wrapUp }),
    )
  }, [])
  if (!dismissed || !planner.ready) return null

  const date = toISODate(now)
  const showWrap = shouldShowCard('wrapUp', now, settings, planner, dismissed.wrapUp)
  // Once the wrap-up is due, the morning brief has done its job.
  const showMorning = !showWrap && shouldShowCard('morning', now, settings, planner, dismissed.morning)

  const dismiss = (kind: 'morning' | 'wrapUp') => {
    setDismissed({ ...dismissed, [kind]: date })
    void setMeta(kind === 'morning' ? 'briefDismissed' : 'wrapDismissed', date)
  }

  return (
    <>
      {showMorning && <Morning date={date} onDone={() => dismiss('morning')} />}
      {showWrap && <WrapUp date={date} onDone={() => dismiss('wrapUp')} />}
    </>
  )
}

function Morning({ date, onDone }: { date: string; onDone: () => void }) {
  const settings = useSettingsStore((s) => s.settings)
  const planner = usePlannerStore()
  const b = morningBrief(date, settings, planner)
  // Nothing in the day yet (e.g. no timetable): nothing to brief.
  if (!b.lessons.length && !b.duties.length && !b.deadlines.length) return null
  return (
    <section className={styles.card} aria-labelledby="brief-heading">
      <h2 id="brief-heading" className={styles.heading}>
        Your morning brief
      </h2>
      <ul className={styles.facts}>
        <li>
          <strong>{b.lessons.length}</strong> lesson{b.lessons.length === 1 ? '' : 's'}
          {b.lessons.length > 0 && `: ${b.lessons.map((l) => `${l.period.label} ${l.schoolClass?.code ?? ''}`).join(', ')}`}
        </li>
        {b.duties.length > 0 && (
          <li>
            <strong>{b.duties.length}</strong> dut{b.duties.length === 1 ? 'y' : 'ies'}: {b.duties.map((d) => `${d.period.label}${d.slot.room ? ` (${d.slot.room})` : ''}`).join(', ')}
          </li>
        )}
        <li className={b.notReady.length ? styles.warn : styles.ok}>
          {b.notReady.length
            ? `! Not ready yet: ${b.notReady.map((l) => `${l.period.label} ${l.schoolClass?.code ?? ''}`).join(', ')}`
            : '✓ Every lesson today is ready'}
        </li>
        {b.deadlines.length > 0 && (
          <li>
            <strong>Coming up:</strong> {b.deadlines.map((d) => `${d.title} (${d.date === date ? 'today' : formatShortDay(parseISODate(d.date))})`).join(', ')}
          </li>
        )}
      </ul>
      <div className={ui.row}>
        <button type="button" className={ui.secondary} aria-label="Got it: hide the morning brief" onClick={onDone}>
          Got it
        </button>
      </div>
    </section>
  )
}

function WrapUp({ date, onDone }: { date: string; onDone: () => void }) {
  const settings = useSettingsStore((s) => s.settings)
  const planner = usePlannerStore()
  const [editing, setEditing] = useState<{ date: string; item: ScheduleItem } | null>(null)
  const next = nextSchoolDay(date, settings, planner)
  const todays = morningBrief(date, settings, planner).lessons
  const nextLessons = next?.items.filter((i) => i.slot.type === 'lesson') ?? []

  return (
    <section className={styles.card} aria-labelledby="wrap-heading">
      <h2 id="wrap-heading" className={styles.heading}>
        Time to stop: end-of-day wrap-up
      </h2>
      {next ? (
        <>
          <h3 className={ui.subheading}>
            {formatDay(parseISODate(next.date))}
            {next.week && ` (${weekName(next.week, settings.weekLabels)})`}
          </h3>
          {nextLessons.length === 0 ? (
            <p className={ui.muted}>No lessons.</p>
          ) : (
            <ul className={styles.list}>
              {nextLessons.map((item) => {
                const r = readiness(item)
                return (
                  <li key={item.period.period}>
                    <span>
                      <strong>
                        {item.period.label} {item.schoolClass?.code}
                      </strong>{' '}
                      {item.lesson?.title ?? ''}
                    </span>
                    <span className={r === 'ready' ? styles.ok : styles.warn}>{READINESS_LABEL[r]}</span>
                    {r !== 'ready' && (
                      <span className={ui.row}>
                        <button
                          type="button"
                          className={ui.primary}
                          aria-label={`Make it for ${item.schoolClass?.code ?? 'this lesson'}`}
                          onClick={() =>
                            go('emergency', {
                              classId: item.schoolClass?.id,
                              topic: item.lesson?.title,
                              date: next.date,
                              period: String(item.period.period),
                            })
                          }
                        >
                          Make it
                        </button>
                        <button
                          type="button"
                          className={ui.quiet}
                          aria-label={`Plan ${item.schoolClass?.code ?? 'this lesson'}`}
                          onClick={() => setEditing({ date: next.date, item })}
                        >
                          Plan
                        </button>
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      ) : (
        <p className={ui.muted}>No school days in the next three weeks.</p>
      )}

      {todays.length > 0 && (
        <>
          <h3 className={ui.subheading}>Notes for next time</h3>
          <p className={ui.hint}>Where did each class get to today? These show up when you plan their next lesson.</p>
          <ul className={styles.list}>
            {todays.map((item) => (
              <NextTimeNote key={item.period.period} date={date} item={item} />
            ))}
          </ul>
        </>
      )}
      <div className={ui.row}>
        <button type="button" className={ui.secondary} onClick={onDone}>
          Done for today
        </button>
      </div>
      {editing && <LessonDialog date={editing.date} item={editing.item} onClose={() => setEditing(null)} />}
    </section>
  )
}

function NextTimeNote({ date, item }: { date: string; item: ScheduleItem }) {
  const saveLesson = usePlannerStore((s) => s.saveLesson)
  const [text, setText] = useState(item.lesson?.nextTimeNote ?? '')
  const [saved, setSaved] = useState(false)
  async function save() {
    if ((item.lesson?.nextTimeNote ?? '') === text.trim()) return
    await saveLesson({
      id: item.lesson?.id,
      classId: item.schoolClass?.id ?? '',
      date,
      period: item.period.period,
      title: item.lesson?.title ?? 'Lesson',
      specPointIds: item.lesson?.specPointIds ?? [],
      resourceIds: item.lesson?.resourceIds ?? [],
      status: item.lesson?.status ?? 'taught',
      nextTimeNote: text.trim() || undefined,
    })
    setSaved(true)
  }
  return (
    <li>
      <label className={ui.field}>
        <span>
          {item.period.label} {item.schoolClass?.code} {saved && <span className={styles.ok}>✓ Saved</span>}
        </span>
        <input value={text} onChange={(e) => { setText(e.target.value); setSaved(false) }} onBlur={() => void save()} placeholder="No pupil names" />
      </label>
    </li>
  )
}
