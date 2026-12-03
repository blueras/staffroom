import { weekName } from '../planner/weeks'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { newSince } from '../../app/changelog'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { formatDay, formatShortDay } from '../../ui/dates'
import { classColourHex } from '../planner/classColours'
import { eventDays, KIND_LABELS } from '../planner/calendar'
import { addDays, minutesOf, parseISODate, toISODate } from '../planner/dates'
import { LessonDialog } from '../planner/LessonDialog'
import { usePlannerStore } from '../planner/plannerStore'
import { daySchedule, readiness, READINESS_LABEL, type ScheduleItem } from '../planner/schedule'
import { useSettingsStore } from '../settings/settingsStore'
import { useNow } from './useNow'
import { BriefCards } from '../brief/BriefCards'
import { greeting, moveWidget, widgetLayout, WIDGETS, type WidgetId } from './widgets'
import styles from './Today.module.css'

const NO_LESSONS: Record<string, string> = {
  weekend: 'It’s the weekend.',
  bankHoliday: 'It’s a bank holiday.',
  holiday: 'It’s a holiday.',
  inset: 'It’s an INSET day.',
}

export function TodayPage() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const planner = usePlannerStore()
  const now = useNow()
  const date = toISODate(now)
  const [customising, setCustomising] = useState(false)
  const [editing, setEditing] = useState<ScheduleItem | null>(null)

  const day = useMemo(() => daySchedule(date, settings, planner), [date, settings, planner])
  const layout = widgetLayout(settings.todayWidgets)

  // Next school day, for weekends and holidays.
  const next = useMemo(() => {
    if (day.status.kind === 'school') return null
    for (let i = 1; i <= 21; i++) {
      const d = daySchedule(addDays(date, i), settings, planner)
      if (d.status.kind === 'school') return d
    }
    return null
  }, [day, date, settings, planner])

  const stopMins = minutesOf(settings.stopWorkingTime) - (now.getHours() * 60 + now.getMinutes())

  const widgets: Record<WidgetId, () => ReactNode> = {
    lessons: () => (
      <>
        {day.status.kind !== 'school' ? (
          <p className={ui.muted}>
            {NO_LESSONS[day.status.kind]} {day.status.label && day.status.label}
            {next && ` Next school day: ${formatDay(parseISODate(next.date))}, ${next.items.filter((i) => i.slot.type === 'lesson').length} lessons.`}
          </p>
        ) : day.items.filter((i) => i.slot.type === 'lesson').length === 0 ? (
          <p className={ui.muted}>
            No lessons today. {planner.slots.length === 0 && <a href="#/timetable">Set up your timetable</a>}
          </p>
        ) : (
          <ul className={styles.lessons}>
            {day.items
              .filter((i) => i.slot.type === 'lesson')
              .map((item) => {
                const r = readiness(item)
                return (
                  <li key={item.period.period}>
                    <button
                      type="button"
                      className={styles.lesson}
                      style={{ borderLeftColor: classColourHex(item.schoolClass?.colour) }}
                      onClick={() => setEditing(item)}
                    >
                      <span className={styles.time}>
                        {item.period.label}
                        <span>{item.period.start}</span>
                      </span>
                      <span className={styles.lessonMain}>
                        <strong>{item.schoolClass?.code ?? 'Class'}</strong>
                        <span>{item.lesson?.title ?? 'Not planned yet'}</span>
                        {item.slot.room && <span className={ui.hint}>Room {item.slot.room}</span>}
                        {(() => {
                          const last = planner.lessons
                            .filter((l) => l.classId === item.schoolClass?.id && l.date < date && l.nextTimeNote)
                            .sort((a, b) => b.date.localeCompare(a.date))[0]
                          return last ? <span className={ui.hint}>Last time: {last.nextTimeNote}</span> : null
                        })()}
                      </span>
                      <span className={styles[`status_${r}`]}>{READINESS_LABEL[r]}</span>
                    </button>
                  </li>
                )
              })}
          </ul>
        )}
      </>
    ),
    duties: () => {
      const duties = day.items.filter((i) => i.slot.type !== 'lesson')
      const meetings = day.events.filter((e) => e.kind === 'meeting')
      if (!duties.length && !meetings.length) return <p className={ui.muted}>Nothing today.</p>
      return (
        <ul className={styles.simpleList}>
          {duties.map((d) => (
            <li key={d.slot.id}>
              <strong>{d.slot.type === 'duty' ? 'Duty' : 'Meeting'}</strong> · {d.period.label} ({d.period.start}–
              {d.period.end}){d.slot.room && ` · ${d.slot.room}`}
            </li>
          ))}
          {meetings.map((e) => (
            <li key={e.id}>
              <strong>Meeting</strong> · {e.title}
              {e.start.length > 10 && ` · ${e.start.slice(11, 16)}`}
            </li>
          ))}
        </ul>
      )
    },
    todos: () => <Todos date={date} />,
    comingUp: () => {
      const end = addDays(date, 7)
      const items = [
        ...planner.events
          .filter((e) => e.kind !== 'holiday' && e.kind !== 'term')
          .filter((e) => {
            const { from } = eventDays(e)
            return from > date && from <= end
          })
          .map((e) => ({ id: e.id, date: e.start.slice(0, 10), title: e.title, what: KIND_LABELS[e.kind] })),
        ...planner.events
          .filter((e) => e.kind === 'holiday' && eventDays(e).from > date && eventDays(e).from <= end)
          .map((e) => ({ id: e.id, date: e.start.slice(0, 10), title: e.title, what: 'Holiday starts' })),
        ...planner.bankHolidays
          .filter((b) => b.date > date && b.date <= end)
          .map((b) => ({ id: b.date, date: b.date, title: b.title, what: 'Bank holiday' })),
        ...planner.tasks
          .filter((t) => !t.done && t.due && t.due > date && t.due <= end)
          .map((t) => ({ id: t.id, date: t.due!, title: t.title, what: 'To-do due' })),
      ].sort((a, b) => a.date.localeCompare(b.date))
      if (!items.length) return <p className={ui.muted}>Nothing in the next 7 days.</p>
      return (
        <ul className={styles.simpleList}>
          {items.map((i) => (
            <li key={i.id}>
              <strong>{formatShortDay(parseISODate(i.date))}</strong> · {i.title}{' '}
              <span className={ui.hint}>({i.what})</span>
            </li>
          ))}
        </ul>
      )
    },
    links: () => (
      <div className={styles.links}>
        {settings.emailProvider === 'gmail' ? (
          <QuickLink href="https://mail.google.com/">Gmail</QuickLink>
        ) : (
          <QuickLink href="https://outlook.office.com/mail/">Outlook</QuickLink>
        )}
        <QuickLink href="https://teams.microsoft.com/">Teams</QuickLink>
        <QuickLink href="https://classroom.google.com/">Google Classroom</QuickLink>
      </div>
    ),
    whatsNew: () => {
      const entries = newSince(settings.lastSeenVersion)
      if (!entries.length) return <p className={ui.muted}>You’re up to date (version {__APP_VERSION__}).</p>
      return (
        <>
          {entries.map((e) => (
            <ul key={e.version} className={styles.simpleList}>
              {e.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          ))}
          <div className={ui.row}>
            <button type="button" className={ui.secondary} onClick={() => void update({ lastSeenVersion: __APP_VERSION__ })}>
              Got it
            </button>
          </div>
        </>
      )
    },
  }

  /** Changes the layout starting from the latest saved version, so quick clicks don't undo each other. */
  const changeLayout = (fn: (current: { id: WidgetId; hidden: boolean }[]) => { id: WidgetId; hidden: boolean }[]) =>
    void update({ todayWidgets: fn(widgetLayout(useSettingsStore.getState().settings.todayWidgets)) })

  return (
    <section aria-labelledby="today-heading" className={styles.page}>
      <div className={styles.header}>
        <div>
          <PageHeading>
            <span id="today-heading">
              {greeting(now.getHours())}
              {settings.firstName && `, ${settings.firstName}`}
            </span>
          </PageHeading>
          <p className={styles.date}>
            {formatDay(now)}
            {day.week && <span className={styles.badge}>{weekName(day.week, settings.weekLabels)}</span>}
          </p>
        </div>
        <div className={styles.headerSide}>
          {day.status.kind === 'school' && (
            <p className={stopMins > 0 ? styles.stopChip : styles.stopChipNow} aria-live="polite">
              {stopMins > 0
                ? `Stop working at ${settings.stopWorkingTime}`
                : `It’s past ${settings.stopWorkingTime}. Time to stop!`}
              {stopMins > 0 && stopMins <= 120 && <span> · {formatLeft(stopMins)} left</span>}
            </p>
          )}
          <a className={ui.primary} href="#/emergency">
            Emergency lesson
          </a>
          <button type="button" className={ui.secondary} aria-pressed={customising} onClick={() => setCustomising(!customising)}>
            {customising ? 'Done' : 'Customise'}
          </button>
        </div>
      </div>

      <BriefCards now={now} />

      {!settings.setupComplete && (
        <div className={styles.setupCard}>
          <p className={ui.text}>
            <strong>Finish setting up Staffroom.</strong> It takes a few minutes and fills this page with your timetable.
          </p>
          <a className={ui.primary} href="#/setup">
            Start setup
          </a>
        </div>
      )}

      <div className={styles.widgets}>
        {layout.map((w, i) => {
          const meta = WIDGETS.find((x) => x.id === w.id)!
          if (w.hidden && !customising) return null
          return (
            <section key={w.id} className={`${styles.widget} ${w.hidden ? styles.hiddenWidget : ''}`} aria-labelledby={`w-${w.id}`}>
              <div className={styles.widgetHead}>
                <h2 id={`w-${w.id}`} className={styles.widgetTitle}>
                  {meta.label}
                </h2>
                {customising && (
                  <div className={ui.row}>
                    <button
                      type="button"
                      className={ui.quiet}
                      aria-label={`Move ${meta.label} up`}
                      disabled={i === 0}
                      onClick={() => changeLayout((l) => moveWidget(l, i, -1))}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={ui.quiet}
                      aria-label={`Move ${meta.label} down`}
                      disabled={i === layout.length - 1}
                      onClick={() => changeLayout((l) => moveWidget(l, i, 1))}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className={ui.secondary}
                      aria-label={`${w.hidden ? 'Show' : 'Hide'} ${meta.label}`}
                      onClick={() => changeLayout((l) => l.map((x, j) => (j === i ? { ...x, hidden: !x.hidden } : x)))}
                    >
                      {w.hidden ? 'Show' : 'Hide'}
                    </button>
                  </div>
                )}
              </div>
              {w.hidden ? <p className={ui.hint}>Hidden</p> : widgets[w.id]()}
            </section>
          )
        })}
      </div>

      {editing && <LessonDialog date={date} item={editing} onClose={() => setEditing(null)} />}
    </section>
  )
}

function formatLeft(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return h ? `${h}h ${m}m` : `${m}m`
}

function QuickLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className={ui.secondary} href={href} target="_blank" rel="noreferrer">
      {children}
      <span className={ui.visuallyHidden}> (opens in a new tab)</span>
    </a>
  )
}

function Todos({ date }: { date: string }) {
  const tasks = usePlannerStore((s) => s.tasks)
  const saveTask = usePlannerStore((s) => s.saveTask)
  const deleteTask = usePlannerStore((s) => s.deleteTask)
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  // Ticked items stay in view until you leave the page, so a mis-click is easy to undo.
  const [justDone, setJustDone] = useState<Set<string>>(new Set())

  const open = tasks
    .filter((t) => !t.done || justDone.has(t.id))
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.due ?? '9999').localeCompare(b.due ?? '9999'))

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    await saveTask({ title: title.trim(), due: due || undefined, done: false })
    setTitle('')
    setDue('')
  }

  return (
    <>
      {open.length === 0 ? (
        <p className={ui.muted}>Nothing to do. Add something below.</p>
      ) : (
        <ul className={styles.todos}>
          {open.map((t) => {
            const overdue = !t.done && t.due && t.due < date
            return (
              <li key={t.id}>
                <label className={ui.check}>
                  <input type="checkbox" checked={t.done} onChange={(e) => {
                      setJustDone((s) => new Set(s).add(t.id))
                      void saveTask({ ...t, done: e.target.checked })
                    }}
                  />
                  <span className={t.done ? styles.done : undefined}>{t.title}</span>
                </label>
                {t.due && (
                  <span className={overdue ? styles.overdue : ui.hint}>
                    {overdue ? '! Overdue · ' : ''}
                    {t.due === date ? 'Today' : formatShortDay(parseISODate(t.due))}
                  </span>
                )}
                <button type="button" className={ui.quiet} onClick={() => void deleteTask(t.id)}>
                  Delete<span className={ui.visuallyHidden}> {t.title}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <form className={ui.rowEnd} onSubmit={add}>
        <label className={ui.field}>
          <span>New to-do</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="For example: Print Y9 worksheets" />
        </label>
        <label className={ui.field}>
          <span>Due (optional)</span>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <button type="submit" className={ui.primary} disabled={!title.trim()}>
          Add
        </button>
      </form>
    </>
  )
}
