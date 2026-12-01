import { useState, type FormEvent } from 'react'
import type { Lesson } from '../../data/types'
import { Dialog } from '../../ui/Dialog'
import ui from '../../ui/controls.module.css'
import { formatDay } from '../../ui/dates'
import { parseISODate } from './dates'
import { usePlannerStore } from './plannerStore'
import { go } from '../../app/useHashRoute'
import { searchResources, useLibraryStore } from '../library/libraryStore'
import type { ScheduleItem } from './schedule'

interface Props {
  date: string
  item: ScheduleItem
  onClose: () => void
}

export function LessonDialog({ date, item, onClose }: Props) {
  const saveLesson = usePlannerStore((s) => s.saveLesson)
  const deleteLesson = usePlannerStore((s) => s.deleteLesson)
  const existing = item.lesson
  const [title, setTitle] = useState(existing?.title ?? '')
  const [status, setStatus] = useState<Lesson['status']>(existing?.status ?? 'planned')
  const [nextTimeNote, setNextTimeNote] = useState(existing?.nextTimeNote ?? '')
  const [resourceIds, setResourceIds] = useState<string[]>(existing?.resourceIds ?? [])
  const [find, setFind] = useState('')
  const resources = useLibraryStore((s) => s.resources)
  const linked = resourceIds.map((id) => resources.find((r) => r.id === id)).filter((r) => r !== undefined)
  const classId = item.schoolClass?.id
  const lastNote = usePlannerStore((s) =>
    s.lessons
      .filter((l) => l.classId === classId && l.date < date && l.nextTimeNote)
      .sort((a, b) => b.date.localeCompare(a.date))[0],
  )
  const suggestions = searchResources(
    resources.filter((r) => !resourceIds.includes(r.id)),
    { query: find },
  )
    .sort((a, b) => Number(Boolean(classId && b.classIds.includes(classId))) - Number(Boolean(classId && a.classIds.includes(classId))))
    .slice(0, 6)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    await saveLesson({
      id: existing?.id,
      classId: item.schoolClass?.id ?? '',
      date,
      period: item.period.period,
      title: title.trim() || 'Lesson',
      specPointIds: existing?.specPointIds ?? [],
      resourceIds,
      status,
      nextTimeNote: nextTimeNote.trim() || undefined,
    })
    onClose()
  }

  const heading = `${item.schoolClass?.code ?? 'Lesson'} · ${item.period.label} · ${formatDay(parseISODate(date))}`
  return (
    <Dialog title={heading} open onClose={onClose}>
      <form onSubmit={onSubmit} className={ui.form}>
        {lastNote && (
          <p className={ui.issue}>
            Last time ({lastNote.date.split('-').reverse().join('/')}): {lastNote.nextTimeNote}
          </p>
        )}
        <label className={ui.field}>
          <span>What’s the lesson?</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="For example: Binary addition" autoFocus />
        </label>
        <label className={ui.field}>
          <span>Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as Lesson['status'])}>
            <option value="planned">Planned (still to finish)</option>
            <option value="ready">Ready to teach</option>
            <option value="taught">Taught</option>
          </select>
        </label>
        <label className={ui.field}>
          <span>Note for next time</span>
          <span className={ui.hint}>Where you got to, what to pick up. No pupil names.</span>
          <textarea rows={3} value={nextTimeNote} onChange={(e) => setNextTimeNote(e.target.value)} />
        </label>
        <fieldset className={ui.plainFieldset}>
          <legend className={ui.subheading}>Resources for this lesson</legend>
          {linked.length > 0 ? (
            <ul className={ui.plainList}>
              {linked.map((r) => (
                <li key={r.id} className={ui.row}>
                  <button type="button" className={ui.quiet} onClick={() => go('library', { id: r.id })}>
                    {r.title}
                  </button>
                  <button type="button" className={ui.quiet} onClick={() => setResourceIds(resourceIds.filter((x) => x !== r.id))}>
                    Unlink<span className={ui.visuallyHidden}> {r.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={ui.hint}>None linked yet.</p>
          )}
          {resources.length > 0 ? (
            <>
              <label className={ui.field}>
                <span>Find a resource to link</span>
                <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search your library" />
              </label>
              <div className={ui.row}>
                {suggestions.map((r) => (
                  <button key={r.id} type="button" className={ui.chip} onClick={() => setResourceIds([...resourceIds, r.id])}>
                    + {r.title}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className={ui.hint}>Import resources in the Library to link them here.</p>
          )}
        </fieldset>
        <div className={ui.row}>
          <button type="submit" className={ui.primary}>
            Save lesson
          </button>
          {existing && (
            <button
              type="button"
              className={ui.danger}
              onClick={() => void deleteLesson(existing.id).then(onClose)}
            >
              Remove lesson plan
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
