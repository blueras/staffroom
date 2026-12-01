import { guessKind, parseIcs } from './ics'

const ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'BEGIN:VEVENT',
  'UID:1',
  'DTSTART;VALUE=DATE:20261026',
  'DTEND;VALUE=DATE:20261031',
  'SUMMARY:October Half Term',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:2',
  'DTSTART;TZID=Europe/London:20261111T160000',
  'DTEND;TZID=Europe/London:20261111T170000',
  'SUMMARY:Year 10 Parents\\, Evening',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:3',
  'DTSTART;VALUE=DATE:20261102',
  'SUMMARY:INSET Day - staff training',
  ' (no pupils)',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n')

describe('parseIcs', () => {
  it('reads all-day and timed events', () => {
    const events = parseIcs(ICS)
    expect(events).toEqual([
      { title: 'October Half Term', start: '2026-10-26', end: '2026-10-30', allDay: true },
      { title: 'INSET Day - staff training(no pupils)', start: '2026-11-02', end: '2026-11-02', allDay: true },
      { title: 'Year 10 Parents, Evening', start: '2026-11-11T16:00', end: '2026-11-11T17:00', allDay: false },
    ])
  })

  it('ignores files with no events', () => {
    expect(parseIcs('hello')).toEqual([])
  })
})

describe('guessKind', () => {
  it.each([
    ['October Half Term', 'holiday'],
    ['Christmas holiday', 'holiday'],
    ['INSET day', 'inset'],
    ['Staff training day', 'inset'],
    ['Autumn term starts', 'term'],
    ['Y11 reports due', 'deadline'],
    ['Year 9 parents evening', 'meeting'],
    ['Sports day', 'other'],
  ])('%s → %s', (title, kind) => {
    expect(guessKind(title)).toBe(kind)
  })
})
