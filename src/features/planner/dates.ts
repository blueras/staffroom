/** Local calendar dates as "YYYY-MM-DD" strings (no time zones, no surprises). */
export type ISODate = string

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function parseISODate(s: ISODate): Date {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(s: ISODate, n: number): ISODate {
  const d = parseISODate(s)
  d.setDate(d.getDate() + n)
  return toISODate(d)
}

/** 1 = Monday … 7 = Sunday */
export function weekday(s: ISODate): number {
  return ((parseISODate(s).getDay() + 6) % 7) + 1
}

export function mondayOf(s: ISODate): ISODate {
  return addDays(s, 1 - weekday(s))
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000)
}

export function today(): ISODate {
  return toISODate(new Date())
}

/** Minutes since midnight for "HH:MM". */
export function minutesOf(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + (m || 0)
}
