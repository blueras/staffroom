import { useState } from 'react'
import type { TimetableSlot } from '../../data/types'
import ui from '../../ui/controls.module.css'
import { useSettingsStore } from '../settings/settingsStore'
import { classColourHex } from './classColours'
import { usePlannerStore } from './plannerStore'
import styles from './Timetable.module.css'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']

/** Pick what happens in each period. One grid for a weekly timetable, two (A and B) for a fortnightly one. */
export function TimetableGrid() {
  const settings = useSettingsStore((s) => s.settings)
  const { classes, slots, saveSlot, deleteSlot } = usePlannerStore()
  const fortnightly = settings.timetableMode === 'weekAB'
  const [week, setWeek] = useState<'A' | 'B'>('A')
  const weekKey: TimetableSlot['week'] = fortnightly ? week : 'both'
  const periods = [...settings.periods].sort((a, b) => a.start.localeCompare(b.start))

  const find = (day: number, period: number) =>
    slots.find((s) => s.day === day && s.period === period && s.week === weekKey)

  async function setCell(day: number, period: number, value: string) {
    const existing = find(day, period)
    if (!value) {
      if (existing) await deleteSlot(existing.id)
      return
    }
    const p = periods.find((x) => x.period === period)!
    const [type, classId] = value.startsWith('class:') ? ['lesson', value.slice(6)] : [value, undefined]
    await saveSlot({
      id: existing?.id,
      week: weekKey,
      day: day as TimetableSlot['day'],
      period,
      start: p.start,
      end: p.end,
      classId,
      room: existing?.room,
      type: type as TimetableSlot['type'],
    })
  }

  return (
    <div className={ui.card}>
      <h2 className={ui.cardHeading}>Timetable</h2>
      {classes.length === 0 && <p className={ui.issue}>! Add your classes first, then choose them here.</p>}
      {fortnightly && (
        <div className={ui.row} role="group" aria-label="Which week">
          {(['A', 'B'] as const).map((w) => (
            <button key={w} type="button" className={ui.chip} aria-pressed={week === w} onClick={() => setWeek(w)}>
              Week {w}
            </button>
          ))}
        </div>
      )}
      <div className={styles.gridScroll}>
        <table className={styles.grid}>
          <caption className={ui.visuallyHidden}>{fortnightly ? `Week ${week} timetable` : 'Weekly timetable'}</caption>
          <thead>
            <tr>
              <th scope="col">Period</th>
              {DAYS.map((d) => (
                <th key={d} scope="col">
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {periods.map((p) => (
              <tr key={p.period}>
                <th scope="row">
                  {p.label}
                  <span className={ui.hint}>
                    {p.start}–{p.end}
                  </span>
                </th>
                {DAYS.map((d, i) => {
                  const slot = find(i + 1, p.period)
                  const value = slot ? (slot.type === 'lesson' ? `class:${slot.classId}` : slot.type) : ''
                  const cls = classes.find((c) => c.id === slot?.classId)
                  return (
                    <td key={d} style={cls ? { boxShadow: `inset 5px 0 0 ${classColourHex(cls.colour)}` } : undefined}>
                      <label>
                        <span className={ui.visuallyHidden}>
                          {d} {p.label}
                        </span>
                        <select value={value} onChange={(e) => void setCell(i + 1, p.period, e.target.value)}>
                          <option value="">—</option>
                          {classes.map((c) => (
                            <option key={c.id} value={`class:${c.id}`}>
                              {c.code}
                            </option>
                          ))}
                          <option value="duty">Duty</option>
                          <option value="meeting">Meeting</option>
                          <option value="free">Free</option>
                        </select>
                      </label>
                      {slot && slot.type !== 'free' && (
                        <label>
                          <span className={ui.visuallyHidden}>
                            Room or place for {d} {p.label}
                          </span>
                          <input
                            className={styles.room}
                            defaultValue={slot.room ?? ''}
                            placeholder="Room"
                            maxLength={20}
                            onBlur={(e) => {
                              const room = e.target.value.trim() || undefined
                              if (room !== slot.room) void saveSlot({ ...slot, room })
                            }}
                          />
                        </label>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
