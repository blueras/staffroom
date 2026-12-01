import type { Period } from '../../data/types'
import ui from '../../ui/controls.module.css'
import { useSettingsStore } from '../settings/settingsStore'
import { minutesOf } from './dates'
import styles from './Timetable.module.css'

const addMinutes = (time: string, mins: number) => {
  const t = minutesOf(time) + mins
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

/** The school day's periods (and breaks, if you have duties then). */
export function PeriodsEditor() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const periods = [...settings.periods].sort((a, b) => a.start.localeCompare(b.start))

  const save = (next: Period[]) => void update({ periods: next })
  const change = (p: Period, changes: Partial<Period>) =>
    save(settings.periods.map((x) => (x.period === p.period ? { ...x, ...changes } : x)))

  function add() {
    const last = periods.at(-1)
    const number = Math.max(0, ...settings.periods.map((p) => p.period)) + 1
    const start = last?.end ?? '09:00'
    save([...settings.periods, { period: number, label: `P${number}`, start, end: addMinutes(start, settings.lessonLengthMinutes) }])
  }

  return (
    <div className={ui.card}>
      <h2 className={ui.cardHeading}>Your school day</h2>
      <p className={ui.muted}>
        Periods and their times. Add “Break” or “Lunch” too if you have duties then.
      </p>
      <ul className={styles.periodList}>
        {periods.map((p) => (
          <li key={p.period} className={styles.periodRow}>
            <label className={ui.field}>
              <span>Name</span>
              <input value={p.label} maxLength={12} size={8} onChange={(e) => change(p, { label: e.target.value })} />
            </label>
            <label className={ui.field}>
              <span>Starts</span>
              <input type="time" value={p.start} onChange={(e) => change(p, { start: e.target.value })} />
            </label>
            <label className={ui.field}>
              <span>Ends</span>
              <input type="time" value={p.end} onChange={(e) => change(p, { end: e.target.value })} />
            </label>
            <button
              type="button"
              className={ui.quiet}
              onClick={() => save(settings.periods.filter((x) => x.period !== p.period))}
            >
              Remove <span className={ui.visuallyHidden}>{p.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className={ui.row}>
        <button type="button" className={ui.secondary} onClick={add}>
          + Add a period
        </button>
      </div>
    </div>
  )
}
