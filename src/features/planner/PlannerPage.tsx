import { weekName } from './weeks'
import { useMemo, useState } from 'react'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { formatShortDay } from '../../ui/dates'
import { useSettingsStore } from '../settings/settingsStore'
import { AddItemDialog } from './AddItemDialog'
import { classColourHex } from './classColours'
import { addDays, mondayOf, parseISODate, today } from './dates'
import { LessonDialog } from './LessonDialog'
import { usePlannerStore } from './plannerStore'
import { daySchedule, readiness, READINESS_LABEL, type ScheduleItem } from './schedule'
import styles from './Planner.module.css'

const NO_LESSONS: Record<string, string> = {
  weekend: 'Weekend',
  bankHoliday: 'Bank holiday',
  holiday: 'Holiday',
  inset: 'INSET day',
}

export function PlannerPage() {
  const settings = useSettingsStore((s) => s.settings)
  const planner = usePlannerStore()
  const [weekStart, setWeekStart] = useState(() => mondayOf(today()))
  const [editing, setEditing] = useState<{ date: string; item: ScheduleItem } | null>(null)
  const [adding, setAdding] = useState<string | null>(null)

  const days = useMemo(
    () => [0, 1, 2, 3, 4].map((i) => daySchedule(addDays(weekStart, i), settings, planner)),
    [weekStart, settings, planner],
  )
  const week = days.find((d) => d.week)?.week ?? null
  const todayIso = today()
  const noTimetable = planner.slots.length === 0

  return (
    <section aria-labelledby="planner-heading" className={styles.page}>
      <PageHeading>
        <span id="planner-heading">Planner</span>
      </PageHeading>

      <div className={styles.toolbar}>
        <div className={ui.row}>
          <button type="button" className={ui.secondary} onClick={() => setWeekStart(addDays(weekStart, -7))}>
            ‹ Previous <span className={ui.visuallyHidden}>week</span>
          </button>
          <button type="button" className={ui.secondary} onClick={() => setWeekStart(mondayOf(today()))}>
            This week
          </button>
          <button type="button" className={ui.secondary} onClick={() => setWeekStart(addDays(weekStart, 7))}>
            Next <span className={ui.visuallyHidden}>week</span> ›
          </button>
        </div>
        <p className={styles.weekLabel} aria-live="polite">
          Week of {formatShortDay(parseISODate(weekStart))}
          {week && <span className={styles.weekBadge}>{weekName(week, settings.weekLabels)}</span>}
        </p>
      </div>

      {noTimetable && (
        <p className={ui.issue}>
          ! Your timetable is empty. Add your classes and lessons in <a href="#/timetable">Timetable</a>, then they’ll
          show here.
        </p>
      )}
      {planner.bankHolidayStatus === 'missing' && (
        <p className={ui.hint}>Bank holidays will appear once Staffroom has downloaded them (needs internet once).</p>
      )}

      <div className={styles.weekScroll}>
        <ol className={styles.week}>
          {days.map((day) => (
            <li
              key={day.date}
              className={styles.day}
              aria-current={day.date === todayIso ? 'date' : undefined}
              aria-label={formatShortDay(parseISODate(day.date))}
            >
              <div className={styles.dayHead}>
                <span className={styles.dayName}>{formatShortDay(parseISODate(day.date))}</span>
                {day.date === todayIso && <span className={styles.todayTag}>Today</span>}
              </div>

              {day.status.kind !== 'school' ? (
                <p className={styles.closed}>
                  <strong>{NO_LESSONS[day.status.kind]}</strong>
                  {day.status.label && day.status.label.toLowerCase() !== NO_LESSONS[day.status.kind].toLowerCase() && (
                    <span>{day.status.label}</span>
                  )}
                  <span className={styles.closedNote}>No lessons</span>
                </p>
              ) : (
                <ul className={styles.slots}>
                  {day.items.length === 0 && <li className={styles.empty}>Nothing timetabled</li>}
                  {day.items.map((item) => (
                    <li key={item.period.period}>
                      {item.slot.type === 'lesson' ? (
                        <button
                          type="button"
                          className={styles.lesson}
                          style={{ borderLeftColor: classColourHex(item.schoolClass?.colour) }}
                          onClick={() => setEditing({ date: day.date, item })}
                        >
                          <span className={styles.slotTop}>
                            <span>{item.period.label}</span>
                            <strong>{item.schoolClass?.code ?? 'Class'}</strong>
                            {item.slot.room && <span>{item.slot.room}</span>}
                          </span>
                          <span className={styles.lessonTitle}>{item.lesson?.title ?? 'Plan this lesson'}</span>
                          <span className={styles[`status_${readiness(item)}`]}>{READINESS_LABEL[readiness(item)]}</span>
                        </button>
                      ) : (
                        <div className={styles.other}>
                          <span className={styles.slotTop}>
                            <span>{item.period.label}</span>
                            <strong>{item.slot.type === 'duty' ? 'Duty' : 'Meeting'}</strong>
                            {item.slot.room && <span>{item.slot.room}</span>}
                          </span>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {(day.events.length > 0 || day.tasksDue.length > 0) && (
                <ul className={styles.extras}>
                  {day.events.map((e) => (
                    <li key={e.id}>
                      <span className={styles.kind}>{e.kind === 'deadline' ? 'Deadline' : e.kind === 'meeting' ? 'Meeting' : 'Event'}</span>{' '}
                      {e.title}
                    </li>
                  ))}
                  {day.tasksDue.map((t) => (
                    <li key={t.id}>
                      <span className={styles.kind}>{t.done ? '✓ Done' : 'To-do'}</span> {t.title}
                    </li>
                  ))}
                </ul>
              )}

              <button type="button" className={ui.quiet} onClick={() => setAdding(day.date)}>
                + Add <span className={ui.visuallyHidden}>to {formatShortDay(parseISODate(day.date))}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      {editing && <LessonDialog date={editing.date} item={editing.item} onClose={() => setEditing(null)} />}
      {adding && <AddItemDialog date={adding} onClose={() => setAdding(null)} />}
    </section>
  )
}
