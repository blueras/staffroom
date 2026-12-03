import type { Assessment, ClassResult, Skill } from './types'

export type Band = 'secure' | 'developing' | 'gap'

/** Thresholds for bands. Status always shows a symbol and a word, never colour alone. */
export function band(percent: number): Band {
  return percent >= 70 ? 'secure' : percent >= 40 ? 'developing' : 'gap'
}

export const BAND_LABEL: Record<Band, string> = {
  secure: '✓ Secure',
  developing: '○ Developing',
  gap: '! Gap',
}

export interface Breakdown {
  key: string
  label: string
  percent: number
  marks: number
  max: number
}

export interface Analysis {
  overall: number
  byQuestion: Breakdown[]
  bySpecPoint: Breakdown[]
  bySkill: Breakdown[]
}

const pct = (m: number, max: number) => (max > 0 ? Math.round((m / max) * 1000) / 10 : 0)

/**
 * Class-level analysis. A question's marks count towards each spec point and skill it tests
 * (split evenly when a question tests several spec points).
 */
export function analyse(a: Assessment, r: ClassResult, pointTitle: (ref: string) => string = (x) => x): Analysis {
  const byQuestion: Breakdown[] = []
  const points = new Map<string, { marks: number; max: number }>()
  const skills = new Map<Skill, { marks: number; max: number }>()
  let total = 0
  let totalMax = 0
  for (const q of a.questions) {
    const got = Math.min(q.maxMarks, Math.max(0, r.averages[q.id] ?? 0))
    if (!(q.id in r.averages)) continue
    byQuestion.push({ key: q.id, label: q.label, percent: pct(got, q.maxMarks), marks: got, max: q.maxMarks })
    total += got
    totalMax += q.maxMarks
    const share = q.specRefs.length ? 1 / q.specRefs.length : 0
    for (const ref of q.specRefs) {
      const p = points.get(ref) ?? { marks: 0, max: 0 }
      points.set(ref, { marks: p.marks + got * share, max: p.max + q.maxMarks * share })
    }
    const s = skills.get(q.skill) ?? { marks: 0, max: 0 }
    skills.set(q.skill, { marks: s.marks + got, max: s.max + q.maxMarks })
  }
  const toList = <K extends string>(m: Map<K, { marks: number; max: number }>, label: (k: K) => string) =>
    [...m.entries()].map(([key, v]) => ({ key, label: label(key), percent: pct(v.marks, v.max), marks: Math.round(v.marks * 10) / 10, max: Math.round(v.max * 10) / 10 }))
  return {
    overall: pct(total, totalMax),
    byQuestion,
    bySpecPoint: toList(points, pointTitle).sort((x, y) => x.key.localeCompare(y.key, undefined, { numeric: true })),
    bySkill: toList(skills, (k) => k),
  }
}

/** Strongest and weakest areas (at least 3 marks' worth, so one tiny question doesn't dominate). */
export function extremes(list: Breakdown[], n = 3): { strongest: Breakdown[]; weakest: Breakdown[] } {
  const weighty = list.filter((b) => b.max >= 3)
  const pool = weighty.length >= 2 ? weighty : list
  const sorted = [...pool].sort((x, y) => y.percent - x.percent)
  return { strongest: sorted.slice(0, n), weakest: sorted.slice(-n).reverse() }
}

/** Change in each spec point since an earlier result for the same class (any assessment). */
export function trend(now: Analysis, before: Analysis | undefined): Map<string, number> {
  const out = new Map<string, number>()
  if (!before) return out
  for (const p of now.bySpecPoint) {
    const old = before.bySpecPoint.find((b) => b.key === p.key)
    if (old) out.set(p.key, Math.round((p.percent - old.percent) * 10) / 10)
  }
  return out
}

/** Latest strength per spec point for a class, across all its results (for the Curriculum page). */
export function latestStrength(
  assessments: Assessment[],
  results: ClassResult[],
  classId: string,
  specId: string,
): Map<string, { percent: number; date: string }> {
  const out = new Map<string, { percent: number; date: string }>()
  const mine = results.filter((r) => r.classId === classId).sort((a, b) => a.date.localeCompare(b.date))
  for (const r of mine) {
    const a = assessments.find((x) => x.id === r.assessmentId)
    if (!a || a.specId !== specId) continue
    for (const p of analyse(a, r).bySpecPoint) out.set(p.key, { percent: p.percent, date: r.date })
  }
  return out
}

/** The class's previous result on the same spec, for "since last time". */
export function previousFor(r: ClassResult, results: ClassResult[], assessments: Assessment[]): { a: Assessment; r: ClassResult } | undefined {
  const a = assessments.find((x) => x.id === r.assessmentId)
  return results
    .filter((x) => x.classId === r.classId && x.id !== r.id && x.date < r.date)
    .map((x) => ({ r: x, a: assessments.find((y) => y.id === x.assessmentId)! }))
    .filter((x) => x.a && (x.a.id === r.assessmentId || (a?.specId && x.a.specId === a.specId)))
    .sort((x, y) => y.r.date.localeCompare(x.r.date))[0]
}
