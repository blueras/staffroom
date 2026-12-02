import { useState, type FormEvent } from 'react'
import ui from '../../ui/controls.module.css'
import { useSettingsStore } from '../settings/settingsStore'
import { CLASS_COLOURS, classColourHex } from './classColours'
import { usePlannerStore } from './plannerStore'
import { allThemes, useThemeStore } from '../themes/themeStore'
import { specLabel, useSpecStore } from '../specs/specStore'
import styles from './Timetable.module.css'

/** Add, edit and remove classes. Classes are codes only: never pupil names. */
export function ClassesEditor() {
  const classes = usePlannerStore((s) => s.classes)
  const saveClass = usePlannerStore((s) => s.saveClass)
  const deleteClass = usePlannerStore((s) => s.deleteClass)
  const subjects = useSettingsStore((s) => s.settings.subjects)
  const customThemes = useThemeStore((s) => s.customThemes)
  const specs = useSpecStore((s) => s.specs)
  const [code, setCode] = useState('')
  const [yearGroup, setYearGroup] = useState('')
  const [subject, setSubject] = useState(subjects[0] ?? '')
  const [colour, setColour] = useState(CLASS_COLOURS[classes.length % CLASS_COLOURS.length].id)
  const [error, setError] = useState('')

  async function onAdd(e: FormEvent) {
    e.preventDefault()
    const clean = code.trim().toUpperCase()
    if (!clean) return
    if (clean.length > 12 || /\s{2,}/.test(clean)) {
      setError('! Keep class codes short, like 10D or 12CS.')
      return
    }
    if (classes.some((c) => c.code.toUpperCase() === clean)) {
      setError(`! You already have a class called ${clean}.`)
      return
    }
    await saveClass({ code: clean, yearGroup: yearGroup.trim(), subject: subject.trim(), colour })
    setCode('')
    setError('')
    setColour(CLASS_COLOURS[(classes.length + 1) % CLASS_COLOURS.length].id)
  }

  return (
    <div className={ui.card}>
      <h2 className={ui.cardHeading}>Your classes</h2>
      <p className={ui.muted}>Use class codes like 10D or 12CS. Never add pupils’ names.</p>

      {classes.length > 0 && (
        <ul className={styles.classList}>
          {classes.map((c) => (
            <li key={c.id} className={styles.classRow} style={{ borderLeftColor: classColourHex(c.colour) }}>
              <strong>{c.code}</strong>
              <span>{[c.yearGroup && `Year ${c.yearGroup}`, c.subject].filter(Boolean).join(' · ')}</span>
              <label className={styles.inlineSelect}>
                <span className={ui.visuallyHidden}>Colour for {c.code}</span>
                <select value={c.colour} onChange={(e) => void saveClass({ ...c, colour: e.target.value })}>
                  {CLASS_COLOURS.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
              </label>
              {specs.length > 0 && (
                <label className={styles.inlineSelect}>
                  <span className={ui.visuallyHidden}>Specification for {c.code}</span>
                  <select value={c.specId ?? ''} onChange={(e) => void saveClass({ ...c, specId: e.target.value || undefined })}>
                    <option value="">No specification</option>
                    {specs.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {specLabel(sp)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className={styles.inlineSelect}>
                <span className={ui.visuallyHidden}>Theme for {c.code}’s resources</span>
                <select
                  value={c.resourceThemeId ?? ''}
                  onChange={(e) => void saveClass({ ...c, resourceThemeId: e.target.value || undefined })}
                >
                  <option value="">Default resource theme</option>
                  {allThemes(customThemes).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className={ui.quiet}
                onClick={() => {
                  if (window.confirm(`Remove ${c.code}? Its lessons on your timetable will be cleared too.`)) void deleteClass(c.id)
                }}
              >
                Remove <span className={ui.visuallyHidden}>{c.code}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className={ui.rowEnd} onSubmit={onAdd}>
        <label className={ui.field}>
          <span>Class code</span>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="10D" maxLength={12} size={8} />
        </label>
        <label className={ui.field}>
          <span>Year group</span>
          <input value={yearGroup} onChange={(e) => setYearGroup(e.target.value)} placeholder="10" maxLength={4} size={4} />
        </label>
        <label className={ui.field}>
          <span>Subject</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} list="subject-options" size={14} />
          <datalist id="subject-options">
            {subjects.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <label className={ui.field}>
          <span>Colour</span>
          <select value={colour} onChange={(e) => setColour(e.target.value)}>
            {CLASS_COLOURS.map((col) => (
              <option key={col.id} value={col.id}>
                {col.name}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={ui.primary} disabled={!code.trim()}>
          Add class
        </button>
      </form>
      {error && <p className={ui.issue}>{error}</p>}
    </div>
  )
}
