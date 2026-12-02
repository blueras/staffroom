import type { SpecPoint } from './types'

/**
 * Turns text copied from an official specification into numbered points. It only ever
 * uses the document's own words and references: nothing is invented. The user checks
 * the result before saving.
 *
 * Recognises references like "1", "1.1", "1.2.3", "3.1a", "1.1(a)", "(a)", "a)" and "A1"
 * at the start of a line. Lines without a reference are joined onto the point above.
 */
const REF = /^\s*((?:[A-Z]{1,2}\d+(?:\.\d+)*)|(?:\d{1,2}(?:\.\d{1,2}){0,4}[a-z]?(?:\s?\([a-z]{1,4}\))?)|(?:\(?[a-z]{1,2}\))|(?:\(?[ivx]{1,4}\)))[.:)]?\s+(\S.*)$/

const MAX_TITLE = 400

function parentOf(ref: string, previous: SpecPoint[]): string | undefined {
  // "(a)" / "a)" style: belongs to the nearest numbered point above.
  if (/^\(?[a-z]{1,2}\)$|^\(?[ivx]{1,4}\)$/.test(ref)) {
    for (let i = previous.length - 1; i >= 0; i--) if (/\d/.test(previous[i].ref)) return previous[i].ref.replace(/\(.*\)$/, '')
    return undefined
  }
  // "1.2.3" → "1.2"; "3.1a" → "3.1"; "1.1(a)" → "1.1"
  const sub = /^(.*?)\s?\([a-z]{1,4}\)$/.exec(ref) ?? /^(\d+(?:\.\d+)*)[a-z]$/.exec(ref)
  if (sub) return sub[1]
  const dotted = /^(.*)\.\d+$/.exec(ref)
  if (dotted) return dotted[1]
  return undefined
}

export function parseSpecText(text: string): SpecPoint[] {
  const points: SpecPoint[] = []
  const seen = new Set<string>()
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.replace(/\s+/g, ' ').trim()
    // Skip page numbers, footers and lines about marks or timings.
    if (!line || /^page \d+|^\d+$|^©/i.test(line) || /^\d+(\.\d+)?\s*(marks?|hours?|%|minutes?)\b/i.test(line)) continue
    const m = REF.exec(line)
    if (m) {
      let ref = m[1].replace(/\s+/g, '')
      const title = m[2].trim()
      // Nested letters like "(a)" are only unique under their parent: make the ref unique.
      const parentRef = parentOf(ref, points)
      if (/^\(?[a-z]{1,2}\)$|^\(?[ivx]{1,4}\)$/.test(ref) && parentRef) ref = `${parentRef}(${ref.replace(/[()]/g, '')})`
      // The same number twice (e.g. a contents list, then the real content): keep the later one.
      if (seen.has(ref)) points.splice(points.findIndex((p) => p.ref === ref), 1)
      seen.add(ref)
      points.push({ id: ref, ref, title: title.slice(0, MAX_TITLE), ...(parentRef ? { parentRef } : {}) })
    } else if (points.length) {
      const last = points[points.length - 1]
      if (last.title.length < MAX_TITLE) last.title = `${last.title} ${line}`.slice(0, MAX_TITLE)
    }
  }
  // Only keep parents that exist.
  const refs = new Set(points.map((p) => p.ref))
  return points.map((p) => (p.parentRef && !refs.has(p.parentRef) ? { id: p.id, ref: p.ref, title: p.title } : p))
}

/** Checks a spec JSON file (e.g. shared by a colleague) and returns a clean spec, or throws. */
export function parseSpecJson(raw: unknown): { board: string; qualification: string; code: string; version?: string; points: SpecPoint[] } {
  const r = raw as Record<string, unknown> | null
  if (!r || typeof r !== 'object' || !Array.isArray(r.points)) throw new Error('This file isn’t a Staffroom specification.')
  const str = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  const points = (r.points as unknown[])
    .map((p) => p as Record<string, unknown>)
    .filter((p) => p && str(p.ref) && str(p.title, MAX_TITLE))
    .map((p) => ({ id: str(p.id) || str(p.ref), ref: str(p.ref), title: str(p.title, MAX_TITLE), ...(str(p.parentRef) ? { parentRef: str(p.parentRef) } : {}) }))
  if (!points.length) throw new Error('That file has no specification points.')
  return { board: str(r.board), qualification: str(r.qualification), code: str(r.code), version: str(r.version) || undefined, points }
}
