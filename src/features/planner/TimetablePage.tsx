import { useState } from 'react'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { useSettingsStore } from '../settings/settingsStore'
import { ClassesEditor } from './ClassesEditor'
import { weekLetter } from './calendar'
import { today } from './dates'
import { PeriodsEditor } from './PeriodsEditor'
import { usePlannerStore } from './plannerStore'
import { TimetableGrid } from './TimetableGrid'
import { referenceFor, WEEK_NAME_PRESETS, weekName } from './weeks'
import styles from './Timetable.module.css'

export function WeekPatternSettings() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const { events, bankHolidays } = usePlannerStore()
  const fortnightly = settings.timetableMode === 'weekAB'
  const thisWeek = weekLetter(today(), settings, events, bankHolidays)
  const preset = WEEK_NAME_PRESETS.find((p) => p.names.A === settings.weekLabels.A && p.names.B === settings.weekLabels.B)
  const [custom, setCustom] = useState(!preset)

  return (
    <div className={ui.card}>
      <h2 className={ui.cardHeading}>Week pattern</h2>
      <fieldset className={ui.plainFieldset}>
        <legend className={ui.subheading}>Your timetable</legend>
        <label className={ui.check}>
          <input type="radio" name="timetableMode" checked={!fortnightly} onChange={() => void update({ timetableMode: 'weekly' })} />
          The same every week
        </label>
        <label className={ui.check}>
          <input type="radio" name="timetableMode" checked={fortnightly} onChange={() => void update({ timetableMode: 'weekAB' })} />
          Two weeks that take turns
        </label>
      </fieldset>

      {fortnightly && (
        <>
          <label className={ui.field}>
            <span>What does your school call them?</span>
            <select
              value={custom ? 'custom' : (preset?.id ?? 'custom')}
              onChange={(e) => {
                const p = WEEK_NAME_PRESETS.find((x) => x.id === e.target.value)
                setCustom(!p)
                if (p) void update({ weekLabels: p.names })
              }}
            >
              {WEEK_NAME_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              <option value="custom">Something else…</option>
            </select>
          </label>
          {custom && (
            <div className={ui.rowEnd}>
              <label className={ui.field}>
                <span>First week’s name</span>
                <input value={settings.weekLabels.A} maxLength={20} onChange={(e) => void update({ weekLabels: { ...settings.weekLabels, A: e.target.value } })} placeholder="e.g. Blue" />
              </label>
              <label className={ui.field}>
                <span>Second week’s name</span>
                <input value={settings.weekLabels.B} maxLength={20} onChange={(e) => void update({ weekLabels: { ...settings.weekLabels, B: e.target.value } })} placeholder="e.g. Gold" />
              </label>
            </div>
          )}

          <fieldset className={ui.plainFieldset}>
            <legend className={ui.subheading}>Which week is it this week?</legend>
            <div className={ui.row}>
              {(['A', 'B'] as const).map((k) => (
                <label key={k} className={ui.check}>
                  <input
                    type="radio"
                    name="thisWeek"
                    checked={Boolean(settings.weekAStartDate) && thisWeek === k}
                    onChange={() => void update({ weekAStartDate: referenceFor(k, today(), settings, events, bankHolidays) })}
                  />
                  {weekName(k, settings.weekLabels)}
                </label>
              ))}
            </div>
            {!settings.weekAStartDate && <p className={ui.issue}>! Tell Staffroom which week it is now, and it works out every other week.</p>}
          </fieldset>
          <label className={ui.check}>
            <input
              type="checkbox"
              checked={settings.weekABSkipsHolidays}
              onChange={(e) => {
                // Keep this week's name the same when the rule changes.
                const keep = thisWeek ?? 'A'
                const next = { ...settings, weekABSkipsHolidays: e.target.checked }
                void update({ weekABSkipsHolidays: e.target.checked, weekAStartDate: referenceFor(keep, today(), next, events, bankHolidays) })
              }}
            />
            Holiday weeks don’t count (the pattern carries on after the holiday)
          </label>
        </>
      )}
    </div>
  )
}

export function TimetablePage() {
  return (
    <section aria-labelledby="timetable-heading" className={styles.page}>
      <PageHeading>
        <span id="timetable-heading">Timetable</span>
      </PageHeading>
      <p className={ui.muted}>Set this up once. Your planner and Today page fill in from it.</p>
      <ClassesEditor />
      <WeekPatternSettings />
      <PeriodsEditor />
      <TimetableGrid />
    </section>
  )
}
