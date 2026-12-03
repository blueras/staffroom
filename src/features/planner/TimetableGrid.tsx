import { useState } from 'react'
import type { TimetableSlot } from '../../data/types'
import ui from '../../ui/controls.module.css'
import { useSettingsStore } from '../settings/settingsStore'
import { classColourHex } from './classColours'
import { usePlannerStore } from './plannerStore'
import { weekLetter } from './calendar'
import { today } from './dates'
import { weekName, type WeekKey } from './weeks'
import styles from './Timetable.module.css'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']

/** Pick what happens in each period. One grid for a weekly timetable, two (A and B) for a fortnightly one. */
export function TimetableGrid() {
  const settings = useSettingsStore((s) => s.settings)
  const { classes, slots, saveSlot, deleteSlot, events, bankHolidays } = usePlannerStore()
  const fortnightly = settings.timetableMode === 'weekAB'
  // Open on the week it is now; either week can be filled in first.
  // Shows the current week until you pick a tab yourself.
  const [picked, setPicked] = useState<WeekKey | null>(null)
  const week: WeekKey = picked ?? weekLetter(today(), settings, events, bankHolidays) ?? 'A'
  const setWeek = setPicked
  const other: WeekKey = week === 'A' ? 'B' : 'A'
  const [copied, setCopied] = useState('')
  const weekKey: TimetableSlot['week'] = fortnightly ? week : 'both'
  const periods = [...settings.periods].sort((a, b) => a.start.localeCompare(b.start))

  const find = (day: number, period: number) =>
    slots.find((s) => s.day === day && s.period === period && s.week === weekKey)

  async function copyToOther() {
    const from = slots.filter((s) => s.week === week)
    const to = slots.filter((s) => s.week === other)
    if (to.length && !window.confirm(`Replace everything in ${weekName(other, settings.weekLabels)} with a copy of ${weekName(week, settings.weekLabels)}?`)) return
    for (const s of to) await deleteSlot(s.id)
    for (const { id: _id, ...s } of from) await saveSlot({ ...s, week: other })
    setCopied(`✓ Copied to ${weekName(other, settings.weekLabels)}. Now change anything that’s different.`)
  }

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
        <>
          <p className={ui.muted}>Fill in either week first. Choose which one you’re editing:</p>
          <div className={ui.row} role="group" aria-label="Which week you’re editing">
            {(['A', 'B'] as const).map((w) => (
              <button key={w} type="button" className={ui.chip} aria-pressed={week === w} onClick={() => {
                setWeek(w)
                setCopied('')
              }}>
                {weekName(w, settings.weekLabels)}
              </button>
            ))}
            <button type="button" className={ui.secondary} disabled={!slots.some((s) => s.week === week)} onClick={() => void copyToOther()}>
              Copy {weekName(week, settings.weekLabels)} to {weekName(other, settings.weekLabels)}
            </button>
          </div>
          {copied && <p role="status" className={ui.ok}>{copied}</p>}
        </>
      )}
      <div className={styles.gridScroll}>
        <table className={styles.grid}>
          <caption className={ui.visuallyHidden}>{fortnightly ? `${weekName(week, settings.weekLabels)} timetable` : 'Weekly timetable'}</caption>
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
                      <select
                        aria-label={`${d} ${p.label}`}
                        value={value}
                        onChange={(e) => void setCell(i + 1, p.period, e.target.value)}
                      >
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
                      {slot && slot.type !== 'free' && (
                          <input
                            aria-label={`Room or place for ${d} ${p.label}`}
                            className={styles.room}
                            defaultValue={slot.room ?? ''}
                            placeholder="Room"
                            maxLength={20}
                            onBlur={(e) => {
                              const room = e.target.value.trim() || undefined
                              if (room !== slot.room) void saveSlot({ ...slot, room })
                            }}
                          />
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
