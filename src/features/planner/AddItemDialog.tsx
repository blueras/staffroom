import { useState, type FormEvent } from 'react'
import type { CalendarEvent } from '../../data/types'
import { Dialog } from '../../ui/Dialog'
import ui from '../../ui/controls.module.css'
import { usePlannerStore } from './plannerStore'

interface Props {
  date: string
  onClose: () => void
}

const KINDS: { value: CalendarEvent['kind'] | 'task'; label: string }[] = [
  { value: 'task', label: 'To-do' },
  { value: 'deadline', label: 'Deadline' },
  { value: 'meeting', label: 'Meeting or event' },
  { value: 'inset', label: 'INSET day (no lessons)' },
  { value: 'holiday', label: 'Holiday (no lessons)' },
  { value: 'other', label: 'Something else' },
]

/** Add a to-do, deadline or calendar event on a day. */
export function AddItemDialog({ date, onClose }: Props) {
  const saveTask = usePlannerStore((s) => s.saveTask)
  const saveEvent = usePlannerStore((s) => s.saveEvent)
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('task')
  const [title, setTitle] = useState('')
  const [start, setStart] = useState(date)
  const [end, setEnd] = useState(date)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    if (kind === 'task') await saveTask({ title: title.trim(), due: start, done: false })
    else await saveEvent({ title: title.trim(), start, end: end < start ? start : end, source: 'manual', kind })
    onClose()
  }

  return (
    <Dialog title="Add to your planner" open onClose={onClose}>
      <form onSubmit={onSubmit} className={ui.form}>
        <label className={ui.field}>
          <span>What is it?</span>
          <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className={ui.field}>
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus required />
        </label>
        <div className={ui.rowEnd}>
          <label className={ui.field}>
            <span>{kind === 'task' ? 'Due' : 'From'}</span>
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
          </label>
          {kind !== 'task' && (
            <label className={ui.field}>
              <span>To</span>
              <input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
            </label>
          )}
        </div>
        <div className={ui.row}>
          <button type="submit" className={ui.primary}>
            Add
          </button>
        </div>
      </form>
    </Dialog>
  )
}
