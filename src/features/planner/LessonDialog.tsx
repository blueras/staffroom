import { useState, type FormEvent } from 'react'
import type { Lesson } from '../../data/types'
import { Dialog } from '../../ui/Dialog'
import ui from '../../ui/controls.module.css'
import { formatDay } from '../../ui/dates'
import { parseISODate } from './dates'
import { usePlannerStore } from './plannerStore'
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

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    await saveLesson({
      id: existing?.id,
      classId: item.schoolClass?.id ?? '',
      date,
      period: item.period.period,
      title: title.trim() || 'Lesson',
      specPointIds: existing?.specPointIds ?? [],
      resourceIds: existing?.resourceIds ?? [],
      status,
      nextTimeNote: nextTimeNote.trim() || undefined,
    })
    onClose()
  }

  const heading = `${item.schoolClass?.code ?? 'Lesson'} · ${item.period.label} · ${formatDay(parseISODate(date))}`
  return (
    <Dialog title={heading} open onClose={onClose}>
      <form onSubmit={onSubmit} className={ui.form}>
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
        <p className={ui.hint}>Linking resources comes with the Library.</p>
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
