import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { useSettingsStore } from '../settings/settingsStore'
import { ClassesEditor } from './ClassesEditor'
import { weekLetter } from './calendar'
import { today } from './dates'
import { PeriodsEditor } from './PeriodsEditor'
import { usePlannerStore } from './plannerStore'
import { TimetableGrid } from './TimetableGrid'
import styles from './Timetable.module.css'

export function WeekPatternSettings() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const { events, bankHolidays } = usePlannerStore()
  const thisWeek = weekLetter(today(), settings, events, bankHolidays)
  return (
    <div className={ui.card}>
      <h2 className={ui.cardHeading}>Week pattern</h2>
      <label className={ui.field}>
        <span>Your timetable</span>
        <select
          value={settings.timetableMode}
          onChange={(e) => void update({ timetableMode: e.target.value as typeof settings.timetableMode })}
        >
          <option value="weekly">Same every week</option>
          <option value="weekAB">Week A and Week B</option>
        </select>
      </label>
      {settings.timetableMode === 'weekAB' && (
        <>
          <label className={ui.field}>
            <span>A date in a Week A</span>
            <span className={ui.hint}>Any day in a week you know is Week A.</span>
            <input
              type="date"
              value={settings.weekAStartDate ?? ''}
              onChange={(e) => void update({ weekAStartDate: e.target.value || undefined })}
            />
          </label>
          <label className={ui.check}>
            <input
              type="checkbox"
              checked={settings.weekABSkipsHolidays}
              onChange={(e) => void update({ weekABSkipsHolidays: e.target.checked })}
            />
            Holiday weeks don’t count (the pattern carries on after the holiday)
          </label>
          <p className={ui.ok}>This week is Week {thisWeek}.</p>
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
