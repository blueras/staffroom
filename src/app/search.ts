import type { Resource, SchoolClass } from '../data/types'
import type { Assessment } from '../features/assess/types'
import type { Spec } from '../features/specs/types'
import type { Route } from './useHashRoute'

export interface SearchItem {
  id: string
  kind: 'Page' | 'Class' | 'Spec point' | 'Resource' | 'Test'
  label: string
  detail?: string
  route: Route
  params?: Record<string, string>
}

export const PAGES: { route: Route; label: string; words?: string }[] = [
  { route: 'today', label: 'Today', words: 'home brief wrap-up' },
  { route: 'planner', label: 'Planner', words: 'week plan lessons' },
  { route: 'timetable', label: 'Timetable', words: 'classes periods week 1 2 a b' },
  { route: 'calendar', label: 'School calendar', words: 'ics holidays inset bank' },
  { route: 'curriculum', label: 'Curriculum', words: 'spec specification scheme of work coverage' },
  { route: 'create', label: 'Create from spec', words: 'make lesson worksheet quiz starter homework knowledge organiser' },
  { route: 'library', label: 'Library', words: 'resources import files' },
  { route: 'assess', label: 'Assessments', words: 'tests marks results analysis data' },
  { route: 'report', label: 'Meeting report', words: 'data department leader summary' },
  { route: 'emergency', label: 'Emergency lesson', words: 'cover no tech' },
  { route: 'feedback', label: 'Class feedback', words: 'whole-class misconceptions' },
  { route: 'themes', label: 'Themes', words: 'look colours fonts' },
  { route: 'settings', label: 'Settings', words: 'backup ai keys notifications' },
]

export function buildIndex(d: { classes: SchoolClass[]; specs: Spec[]; resources: Resource[]; assessments: Assessment[] }): (SearchItem & { text: string })[] {
  const items: (SearchItem & { text: string })[] = []
  for (const p of PAGES) items.push({ id: `page-${p.route}`, kind: 'Page', label: p.label, route: p.route, text: `${p.label} ${p.words ?? ''}` })
  for (const c of d.classes)
    items.push({ id: `class-${c.id}`, kind: 'Class', label: c.code, detail: [c.yearGroup && `Year ${c.yearGroup}`, c.subject].filter(Boolean).join(' · '), route: 'curriculum', params: { classId: c.id }, text: `${c.code} ${c.subject} year ${c.yearGroup}` })
  for (const s of d.specs)
    for (const p of s.points)
      items.push({ id: `pt-${s.id}-${p.ref}`, kind: 'Spec point', label: `${p.ref} ${p.title}`, detail: s.code || s.qualification, route: 'curriculum', params: { spec: s.id, point: p.ref }, text: `${p.ref} ${p.title} ${s.code}` })
  for (const r of d.resources)
    items.push({ id: `res-${r.id}`, kind: 'Resource', label: r.title, detail: r.tags.join(', '), route: 'library', params: { id: r.id }, text: `${r.title} ${r.topic} ${r.tags.join(' ')} ${r.specPointIds.map((x) => x.split(':').pop()).join(' ')}` })
  for (const a of d.assessments)
    items.push({ id: `test-${a.id}`, kind: 'Test', label: a.title, route: 'assess', params: { enter: a.id }, text: a.title })
  return items
}

/** Every word must match; exact starts (e.g. a spec ref or class code) rank first. */
export function search(index: (SearchItem & { text: string })[], query: string, limit = 12): SearchItem[] {
  const q = query.trim().toLowerCase()
  if (!q) return index.filter((i) => i.kind === 'Page').slice(0, limit)
  const words = q.split(/\s+/)
  return index
    .map((i) => ({ i, t: i.text.toLowerCase(), l: i.label.toLowerCase() }))
    .filter(({ t }) => words.every((w) => t.includes(w)))
    .sort((a, b) => Number(b.l.startsWith(q)) - Number(a.l.startsWith(q)) || a.l.length - b.l.length)
    .slice(0, limit)
    .map(({ i }) => i)
}
