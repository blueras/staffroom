import type { CalendarEvent } from '../../data/types'
import { addDays, toISODate } from './dates'

export interface IcsEvent {
  title: string
  start: string // "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM" (local time)
  end: string
  allDay: boolean
}

function unfold(text: string): string[] {
  return text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n')
}

function unescape(value: string): string {
  return value.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim()
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Turns an iCalendar date or date-time into local "YYYY-MM-DD" or "YYYY-MM-DDTHH:MM". */
function parseIcsDate(value: string, params: string): { value: string; allDay: boolean } | null {
  const date = /^(\d{4})(\d{2})(\d{2})$/.exec(value)
  if (date || /VALUE=DATE(?!-)/i.test(params)) {
    const m = date ?? /^(\d{4})(\d{2})(\d{2})/.exec(value)
    return m ? { value: `${m[1]}-${m[2]}-${m[3]}`, allDay: true } : null
  }
  const dt = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(value)
  if (!dt) return null
  const [, y, mo, d, h, mi, , z] = dt
  if (z) {
    const local = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi))
    return { value: `${toISODate(local)}T${pad(local.getHours())}:${pad(local.getMinutes())}`, allDay: false }
  }
  // Floating or TZID times: treated as local time (the school's own time zone).
  return { value: `${y}-${mo}-${d}T${h}:${mi}`, allDay: false }
}

/** Reads the events in an .ics calendar file. Repeating events are taken at their first date. */
export function parseIcs(text: string): IcsEvent[] {
  const events: IcsEvent[] = []
  let current: Record<string, { value: string; params: string }> | null = null
  for (const line of unfold(text)) {
    if (line === 'BEGIN:VEVENT') current = {}
    else if (line === 'END:VEVENT') {
      if (current) {
        const s = current.DTSTART && parseIcsDate(current.DTSTART.value, current.DTSTART.params)
        if (s) {
          const e = current.DTEND && parseIcsDate(current.DTEND.value, current.DTEND.params)
          let end = e ? e.value : s.value
          // All-day end dates in iCalendar are the day after the last day.
          if (s.allDay && e && e.value > s.value) end = addDays(e.value, -1)
          events.push({ title: unescape(current.SUMMARY?.value ?? 'Untitled'), start: s.value, end, allDay: s.allDay })
        }
      }
      current = null
    } else if (current) {
      const colon = line.indexOf(':')
      if (colon < 0) continue
      const [name, ...params] = line.slice(0, colon).split(';')
      current[name.toUpperCase()] = { value: line.slice(colon + 1), params: params.join(';') }
    }
  }
  return events.sort((a, b) => a.start.localeCompare(b.start))
}

/** A best guess at what kind of event this is, from its title. The user can change it before importing. */
export function guessKind(title: string): CalendarEvent['kind'] {
  const t = title.toLowerCase()
  if (/\binset\b|training day|staff (development|training) day|non[- ]pupil day|teacher day/.test(t)) return 'inset'
  if (
    /half[- ]?term|holiday|vacation|school (is )?closed|closure|(christmas|easter|summer|winter|spring) break/.test(t)
  ) {
    return 'holiday'
  }
  if (/term (starts|ends|begins|start|end)|(start|end|first day|last day) of (the )?term|first day back/.test(t)) {
    return 'term'
  }
  if (/deadline|\bdue\b|submission|submit|data drop|data entry|reports? (due|deadline)/.test(t)) return 'deadline'
  if (/meeting|briefing|parents'? ?evening|consultation|governors|\bcpd\b|twilight/.test(t)) return 'meeting'
  return 'other'
}
