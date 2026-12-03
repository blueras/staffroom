import type { MadeContent, Sheet, SheetSection, Slide } from '../../data/content'
import type { SchoolClass } from '../../data/types'
import type { Spec } from '../specs/types'
import { analyse, band, BAND_LABEL, extremes, trend } from './analysis'
import { strategiesFor } from './strategies'
import { SKILLS, type Assessment, type ClassResult, type Skill } from './types'

export interface ReportInput {
  title: string
  results: ClassResult[]
  assessments: Assessment[]
  allResults: ClassResult[]
  classes: SchoolClass[]
  specs: Spec[]
  /** Optional teacher note for the actions section (e.g. agreed department actions). */
  note?: string
}

const skillLabel = (k: string) => SKILLS.find((s) => s.id === k)?.label ?? k
const pctText = (n: number) => `${Math.round(n)}%`
const ukDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/**
 * A department-meeting summary: class-level only. One overview, then a page per class result
 * with charts, strengths, gaps, change since last time and next steps.
 */
export function buildReport(i: ReportInput): MadeContent {
  const rows = i.results
    .map((r) => ({ r, a: i.assessments.find((a) => a.id === r.assessmentId)!, c: i.classes.find((c) => c.id === r.classId) }))
    .filter((x) => x.a)
    .sort((x, y) => (x.c?.code ?? '').localeCompare(y.c?.code ?? '') || x.r.date.localeCompare(y.r.date))

  const overview: string[][] = [['Class', 'Assessment', 'Date', 'Overall', 'Since last time']]
  const slides: Slide[] = []
  const sections: SheetSection[] = []

  for (const { r, a, c } of rows) {
    const spec = i.specs.find((s) => s.id === a.specId)
    const title = (ref: string) => spec?.points.find((p) => p.ref === ref)?.title ?? ''
    const x = analyse(a, r, title)
    const prev = i.allResults
      .filter((p) => p.classId === r.classId && p.id !== r.id && p.date < r.date)
      .map((p) => ({ p, pa: i.assessments.find((q) => q.id === p.assessmentId) }))
      .filter((p) => p.pa && (p.pa.id === a.id || (a.specId && p.pa.specId === a.specId)))
      .sort((m, n) => n.p.date.localeCompare(m.p.date))[0]
    const before = prev ? analyse(prev.pa!, prev.p, title) : undefined
    const delta = before ? Math.round((x.overall - before.overall) * 10) / 10 : undefined
    const changes = trend(x, before)
    const ex = extremes(x.bySpecPoint)
    const name = c?.code ?? 'Class'
    overview.push([name, a.title, ukDate(r.date), `${pctText(x.overall)} ${BAND_LABEL[band(x.overall)]}`, delta === undefined ? '—' : `${delta >= 0 ? '+' : ''}${delta} points`])

    const weak = x.bySpecPoint.filter((p) => band(p.percent) !== 'secure').sort((m, n) => m.percent - n.percent).slice(0, 3)
    const actions = weak.map((p) => {
      const skills = new Map<Skill, number>()
      for (const q of a.questions) if (q.specRefs.includes(p.key)) skills.set(q.skill, (skills.get(q.skill) ?? 0) + q.maxMarks)
      const skill = [...skills.entries()].sort((m, n) => n[1] - m[1])[0]?.[0] ?? 'understanding'
      return `${p.key} ${p.label} (${pctText(p.percent)}): ${strategiesFor(skill, band(p.percent))[1] ?? strategiesFor(skill, band(p.percent))[0]}`
    })
    const strengthsText = ex.strongest.map((p) => `${p.key} ${p.label} (${pctText(p.percent)})`)
    const gapsText = ex.weakest.map((p) => `${p.key} ${p.label} (${pctText(p.percent)})`)
    const improved = [...changes.entries()].filter(([, d]) => d >= 10).map(([k, d]) => `${k} up ${d} points`)

    slides.push({
      title: `${name}: ${a.title}`,
      blocks: [
        { type: 'callout', text: `Overall ${pctText(x.overall)} · ${BAND_LABEL[band(x.overall)]}${delta === undefined ? '' : ` · ${delta >= 0 ? 'up' : 'down'} ${Math.abs(delta)} points since last time`}` },
        { type: 'chart', title: 'By spec point', labels: x.bySpecPoint.map((p) => p.key), values: x.bySpecPoint.map((p) => p.percent) },
      ],
      notes: [`Strongest: ${strengthsText.join('; ')}`, `Gaps: ${gapsText.join('; ')}`].join('\n'),
    })
    slides.push({
      title: `${name}: strengths, gaps and next steps`,
      blocks: [
        { type: 'paragraph', text: 'Strongest:' },
        { type: 'bullets', items: strengthsText },
        { type: 'paragraph', text: 'Biggest gaps:' },
        { type: 'bullets', items: gapsText },
        ...(actions.length ? [{ type: 'paragraph' as const, text: 'Next steps:' }, { type: 'bullets' as const, items: actions }] : []),
      ],
    })

    sections.push({
      heading: `${name}: ${a.title} (${ukDate(r.date)})`,
      blocks: [
        { type: 'callout', text: `Overall ${pctText(x.overall)} · ${BAND_LABEL[band(x.overall)]}${r.sat ? ` · ${r.sat} sat it` : ''}${delta === undefined ? '' : ` · ${delta >= 0 ? '+' : ''}${delta} points since last time`}` },
        { type: 'chart', title: 'By spec point', labels: x.bySpecPoint.map((p) => `${p.key} ${p.label}`.slice(0, 50)), values: x.bySpecPoint.map((p) => p.percent) },
        { type: 'chart', title: 'By skill', labels: x.bySkill.map((s) => skillLabel(s.key)), values: x.bySkill.map((s) => s.percent) },
        { type: 'paragraph', text: `Strongest: ${strengthsText.join('; ')}.` },
        { type: 'paragraph', text: `Biggest gaps: ${gapsText.join('; ')}.` },
        ...(improved.length ? [{ type: 'paragraph' as const, text: `Improved: ${improved.join('; ')}.` }] : []),
        ...(actions.length ? [{ type: 'bullets' as const, items: actions }] : []),
      ],
    })
  }

  const overviewSlide: Slide = {
    title: i.title,
    blocks: [
      { type: 'table', header: true, rows: overview },
      ...(rows.length > 1
        ? [{ type: 'chart' as const, title: 'Overall by class', labels: rows.map((x) => `${x.c?.code ?? ''} ${x.a.title}`.trim()), values: rows.map((x) => analyse(x.a, x.r).overall) }]
        : []),
    ],
    notes: 'Class-level results only. No individual pupil data is held in Staffroom.',
  }
  const sheet: Sheet = {
    title: i.title,
    subtitle: 'Class-level summary · no individual pupil data',
    sections: [
      { heading: 'Overview', blocks: [{ type: 'table', header: true, rows: overview }] },
      ...sections,
      ...(i.note?.trim() ? [{ heading: 'Actions agreed', blocks: [{ type: 'paragraph' as const, text: i.note.trim() }] }] : []),
    ],
  }
  return { kind: 'made', slides: [overviewSlide, ...slides], sheet, input: { resultIds: i.results.map((r) => r.id) } }
}
