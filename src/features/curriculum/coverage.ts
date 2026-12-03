import type { Lesson, Resource } from '../../data/types'
import type { Scheme } from '../assess/types'
import type { Spec, SpecPoint } from '../specs/types'
import { specPointId } from '../create/make'

export type CoverStatus = 'taught' | 'planned' | 'none'

export interface PointCoverage {
  status: CoverStatus
  lessons: Lesson[]
  resources: Resource[]
  /** Last date it was taught, if any. */
  lastTaught?: string
}

export const COVER_LABEL: Record<CoverStatus, string> = {
  taught: '✓ Taught',
  planned: '○ Planned',
  none: '! Not covered',
}

const isLeaf = (spec: Spec, p: SpecPoint) => !spec.points.some((x) => x.parentRef === p.ref)

/** Coverage for every point of a spec, optionally for one class. Headings take their children's status. */
export function coverage(spec: Spec, lessons: Lesson[], resources: Resource[], today: string, classId?: string): Map<string, PointCoverage> {
  const out = new Map<string, PointCoverage>()
  const mine = lessons.filter((l) => !classId || l.classId === classId)
  for (const p of spec.points) {
    const id = specPointId(spec.id, p.ref)
    const ls = mine.filter((l) => l.specPointIds.includes(id)).sort((a, b) => a.date.localeCompare(b.date))
    const taught = ls.filter((l) => l.date < today || l.status === 'taught')
    out.set(p.ref, {
      status: taught.length ? 'taught' : ls.length ? 'planned' : 'none',
      lessons: ls,
      resources: resources.filter((r) => r.specPointIds.includes(id)),
      lastTaught: taught.at(-1)?.date,
    })
  }
  // Headings: taught if all their leaves are taught, planned if any leaf is covered.
  const leavesUnder = (ref: string): SpecPoint[] => {
    const kids = spec.points.filter((x) => x.parentRef === ref)
    return kids.flatMap((k) => (isLeaf(spec, k) ? [k] : leavesUnder(k.ref)))
  }
  for (const p of spec.points) {
    if (isLeaf(spec, p)) continue
    const own = out.get(p.ref)!
    const leaves = leavesUnder(p.ref).map((l) => out.get(l.ref)!.status)
    if (!leaves.length || own.status === 'taught') continue
    const status: CoverStatus = leaves.every((s) => s === 'taught') ? 'taught' : leaves.some((s) => s !== 'none') ? 'planned' : own.status
    out.set(p.ref, { ...own, status })
  }
  return out
}

export function coverageSummary(spec: Spec, cov: Map<string, PointCoverage>): { taught: number; planned: number; total: number } {
  const leaves = spec.points.filter((p) => isLeaf(spec, p))
  return {
    taught: leaves.filter((p) => cov.get(p.ref)?.status === 'taught').length,
    planned: leaves.filter((p) => cov.get(p.ref)?.status === 'planned').length,
    total: leaves.length,
  }
}

/** Splits a spec's points, in order, into roughly equal blocks (e.g. six half terms). No AI, no guessing. */
export function suggestScheme(spec: Spec, blockNames: string[]): Scheme['blocks'] {
  const leaves = spec.points.filter((p) => isLeaf(spec, p))
  const size = Math.ceil(leaves.length / Math.max(1, blockNames.length))
  return blockNames.map((name, i) => ({ id: crypto.randomUUID(), name, refs: leaves.slice(i * size, (i + 1) * size).map((p) => p.ref) }))
}

/** The next point in a class's scheme of work that it hasn't been taught or planned yet. */
export function nextInScheme(scheme: Scheme | undefined, cov: Map<string, PointCoverage>): { block: string; ref: string } | undefined {
  if (!scheme) return undefined
  for (const b of scheme.blocks) for (const ref of b.refs) if ((cov.get(ref)?.status ?? 'none') === 'none') return { block: b.name, ref }
  return undefined
}

export const HALF_TERMS = ['Autumn 1', 'Autumn 2', 'Spring 1', 'Spring 2', 'Summer 1', 'Summer 2']
