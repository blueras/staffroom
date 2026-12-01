import { useState } from 'react'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { formatShortDay } from '../../ui/dates'
import { useSettingsStore } from '../settings/settingsStore'
import { AddItemDialog } from './AddItemDialog'
import { eventDays, KIND_LABELS } from './calendar'
import { CalendarImport } from './CalendarImport'
import { addDays, parseISODate, today } from './dates'
import { usePlannerStore } from './plannerStore'
import styles from './Calendar.module.css'

const REGION_NAMES: Record<string, string> = {
  'england-and-wales': 'England and Wales',
  scotland: 'Scotland',
  'northern-ireland': 'Northern Ireland',
}

export function CalendarPage() {
  const region = useSettingsStore((s) => s.settings.bankHolidayRegion)
  const { events, bankHolidays, bankHolidayStatus, deleteEvent } = usePlannerStore()
  const [adding, setAdding] = useState(false)
  const [showPast, setShowPast] = useState(false)
  const from = showPast ? '0000' : addDays(today(), -1)

  const upcoming = events
    .filter((e) => eventDays(e).to >= from)
    .sort((a, b) => a.start.localeCompare(b.start))
  const nextBank = bankHolidays.filter((b) => b.date >= today()).slice(0, 6)

  return (
    <section aria-labelledby="calendar-heading" className={styles.page}>
      <PageHeading>
        <span id="calendar-heading">School calendar</span>
      </PageHeading>

      <CalendarImport />

      <div className={ui.card}>
        <div className={styles.headRow}>
          <h2 className={ui.cardHeading}>Your events</h2>
          <button type="button" className={ui.secondary} onClick={() => setAdding(true)}>
            + Add an event
          </button>
        </div>
        <label className={ui.check}>
          <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
          Show past events
        </label>
        {upcoming.length === 0 ? (
          <p className={ui.muted}>No events yet. Import your school calendar above, or add term dates and INSET days by hand.</p>
        ) : (
          <ul className={styles.list}>
            {upcoming.map((e) => {
              const { from: s, to } = eventDays(e)
              return (
                <li key={e.id} className={styles.item}>
                  <span className={styles.when}>
                    {formatShortDay(parseISODate(s))}
                    {to !== s && ` – ${formatShortDay(parseISODate(to))}`}
                  </span>
                  <span className={styles.title}>{e.title}</span>
                  <span className={styles.kind}>{KIND_LABELS[e.kind]}</span>
                  <button type="button" className={ui.quiet} onClick={() => void deleteEvent(e.id)}>
                    Delete <span className={ui.visuallyHidden}>{e.title}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className={ui.card}>
        <h2 className={ui.cardHeading}>Bank holidays</h2>
        {bankHolidayStatus === 'ok' ? (
          <>
            <p className={ui.ok}>
              ✓ Up to date for {REGION_NAMES[region] ?? region}, from GOV.UK. They update automatically.
            </p>
            <ul className={styles.list}>
              {nextBank.map((b) => (
                <li key={b.date} className={styles.item}>
                  <span className={styles.when}>{formatShortDay(parseISODate(b.date))}</span>
                  <span className={styles.title}>{b.title}</span>
                </li>
              ))}
            </ul>
          </>
        ) : bankHolidayStatus === 'missing' ? (
          <p className={ui.issue}>! Bank holidays haven’t downloaded yet. Open Staffroom once while online.</p>
        ) : (
          <p className={ui.muted}>Loading…</p>
        )}
        <p className={ui.hint}>Change the region in Settings.</p>
      </div>

      {adding && <AddItemDialog date={today()} onClose={() => setAdding(false)} />}
    </section>
  )
}
