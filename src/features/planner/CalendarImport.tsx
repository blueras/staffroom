import { useState } from 'react'
import type { CalendarEvent } from '../../data/types'
import ui from '../../ui/controls.module.css'
import { formatShortDay } from '../../ui/dates'
import { parseISODate } from './dates'
import { guessKind, parseIcs } from './ics'
import { KIND_LABELS } from './calendar'
import { usePlannerStore } from './plannerStore'
import styles from './Calendar.module.css'

interface Row {
  title: string
  start: string
  end: string
  kind: CalendarEvent['kind']
  include: boolean
}

/** Import a school calendar (.ics file), check the guesses, then save. */
export function CalendarImport() {
  const importEvents = usePlannerStore((s) => s.importEvents)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [replace, setReplace] = useState(true)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  async function onFile(file: File | undefined) {
    if (!file) return
    const events = parseIcs(await file.text())
    if (!events.length) {
      setRows(null)
      setMessage({ ok: false, text: '! No events found in that file. Check it’s an .ics calendar file.' })
      return
    }
    setMessage(null)
    setRows(events.map((e) => ({ ...e, kind: guessKind(e.title), include: true })))
  }

  async function save() {
    if (!rows) return
    const chosen = rows.filter((r) => r.include)
    const n = await importEvents(
      chosen.map(({ title, start, end, kind }) => ({ title, start, end, kind, source: 'ics' as const })),
      replace,
    )
    setRows(null)
    setMessage({ ok: true, text: `✓ Imported ${n} events. Holidays and INSET days now show with no lessons.` })
  }

  const update = (i: number, changes: Partial<Row>) =>
    setRows((r) => r && r.map((row, j) => (j === i ? { ...row, ...changes } : row)))

  return (
    <div className={ui.card}>
      <h2 className={ui.cardHeading}>Import your school calendar</h2>
      <p className={ui.muted}>
        Download your school calendar as an <strong>.ics</strong> file (look for “Export”, “Download” or “Add to
        calendar” on the school calendar), then choose it here. It stays on this device.
      </p>
      <label className={ui.field}>
        <span>Calendar file (.ics)</span>
        <input
          type="file"
          accept=".ics,text/calendar"
          onChange={(e) => {
            void onFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </label>

      {rows && (
        <>
          <p className={ui.text}>
            Found {rows.length} events. Check what kind each one is; holidays and INSET days block out lessons.
          </p>
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Import</th>
                  <th scope="col">Date</th>
                  <th scope="col">Event</th>
                  <th scope="col">Kind</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Import ${r.title}`}
                        checked={r.include}
                        onChange={(e) => update(i, { include: e.target.checked })}
                      />
                    </td>
                    <td>
                      {formatShortDay(parseISODate(r.start))}
                      {r.end.slice(0, 10) !== r.start.slice(0, 10) && ` – ${formatShortDay(parseISODate(r.end))}`}
                    </td>
                    <td>{r.title}</td>
                    <td>
                      <select
                        aria-label={`Kind of event for ${r.title}`}
                        value={r.kind}
                        onChange={(e) => update(i, { kind: e.target.value as Row['kind'] })}
                      >
                        {Object.entries(KIND_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <label className={ui.check}>
            <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
            Replace events I imported before
          </label>
          <div className={ui.row}>
            <button type="button" className={ui.primary} onClick={() => void save()}>
              Import {rows.filter((r) => r.include).length} events
            </button>
            <button type="button" className={ui.quiet} onClick={() => setRows(null)}>
              Cancel
            </button>
          </div>
        </>
      )}
      {message && (
        <p role="status" className={message.ok ? ui.ok : ui.issue}>
          {message.text}
        </p>
      )}
    </div>
  )
}
