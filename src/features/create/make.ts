import { askAi } from '../../ai/aiStore'
import type { Schema } from '../../ai/schema'
import type { Block, MadeContent, Sheet, Slide } from '../../data/content'
import type { Resource } from '../../data/types'
import { specLabel } from '../specs/specStore'
import type { Spec, SpecPoint } from '../specs/types'

export type MakeKind = 'lesson' | 'worksheet' | 'quiz' | 'starter' | 'homework' | 'organiser'
export type Level = 'standard' | 'easy' | 'stretch'

export const KINDS: { id: MakeKind; label: string; hint: string; type: Resource['type'] }[] = [
  { id: 'lesson', label: 'Lesson', hint: 'Slides with teacher notes, plus a worksheet', type: 'slides' },
  { id: 'worksheet', label: 'Worksheet', hint: 'Explanations and tasks to work through', type: 'worksheet' },
  { id: 'quiz', label: 'Quiz or test', hint: 'Exam-style questions with marks and a mark scheme', type: 'worksheet' },
  { id: 'starter', label: 'Retrieval starter', hint: 'Five quick questions with answers to reveal', type: 'slides' },
  { id: 'homework', label: 'Homework', hint: 'A short independent task sheet', type: 'worksheet' },
  { id: 'organiser', label: 'Knowledge organiser', hint: 'Key words, key facts and common mistakes on one page', type: 'worksheet' },
]

export const LEVELS: { id: Level; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'easy', label: 'Easy language (EAL and SEN friendly)' },
  { id: 'stretch', label: 'Stretch and challenge' },
]

export interface MakeRequest {
  kind: MakeKind
  level: Level
  spec: Spec
  points: SpecPoint[]
  minutes: number
  questionCount: number
  /** Optional extra steer from the teacher about the subject (e.g. "focus on worked examples"). */
  focus: string
  /** Bumped by "Make another version" so the answer isn't reused from the cache. */
  variation: number
}

/** What the AI sends back. One shape for every kind; each kind fills the parts it needs. */
export interface Generated {
  title: string
  objectives: string[]
  keywords: { term: string; definition: string }[]
  slides: { title: string; points: string[]; notes: string; question?: string; answer?: string }[]
  sections: { heading: string; text?: string; bullets?: string[]; questions?: { question: string; marks?: number; answer?: string }[] }[]
  misconceptions: string[]
}

const str: Schema = { type: 'string', maxLength: 1200 }
const strList: Schema = { type: 'array', items: str, maxItems: 30 }

export const GENERATED_SCHEMA: Schema = {
  type: 'object',
  required: ['title', 'objectives', 'keywords', 'slides', 'sections', 'misconceptions'],
  properties: {
    title: { type: 'string', maxLength: 160 },
    objectives: strList,
    keywords: { type: 'array', maxItems: 20, items: { type: 'object', required: ['term', 'definition'], properties: { term: str, definition: str } } },
    slides: {
      type: 'array',
      maxItems: 20,
      items: {
        type: 'object',
        required: ['title', 'points', 'notes'],
        properties: { title: str, points: strList, notes: str, question: str, answer: str },
      },
    },
    sections: {
      type: 'array',
      maxItems: 12,
      items: {
        type: 'object',
        required: ['heading'],
        properties: {
          heading: str,
          text: { type: 'string', maxLength: 3000 },
          bullets: strList,
          questions: {
            type: 'array',
            maxItems: 30,
            items: { type: 'object', required: ['question'], properties: { question: str, marks: { type: 'number' }, answer: str } },
          },
        },
      },
    },
    misconceptions: strList,
  },
}

const KIND_INSTRUCTIONS: Record<MakeKind, (r: MakeRequest) => string> = {
  lesson: (r) =>
    `Make a ${r.minutes}-minute lesson: 8–12 slides (a starter, explanations with examples, checks for understanding with a question and answer, a main task, a plenary) with clear teacher notes on each slide, and a worksheet in "sections" with tasks and questions (include answers). Fill objectives and keywords.`,
  worksheet: () => 'Make a worksheet in "sections": a short explanation, a worked example, then tasks and questions that build in difficulty (include answers). Leave "slides" empty. Fill keywords.',
  quiz: (r) =>
    `Make an exam-style quiz of ${r.questionCount} questions in "sections", in the style of this qualification, each with marks and a mark-scheme answer. Use a mix of recall, application and longer answers. Leave "slides" empty.`,
  starter: () => 'Make a retrieval starter: exactly 5 short recall questions as 5 "slides", each with one question and its answer (points can be empty). Also list them in one "section" with answers. Fill keywords.',
  homework: (r) => `Make a homework sheet of about ${r.questionCount} tasks in "sections" that pupils can do on their own, with answers. Leave "slides" empty.`,
  organiser: () =>
    'Make a one-page knowledge organiser: 8–12 keywords with definitions, "sections" of key facts as bullets (one section per main idea), and common misconceptions. Leave "slides" empty.',
}

const LEVEL_INSTRUCTIONS: Record<Level, string> = {
  standard: 'Pitch it at the level of the qualification.',
  easy: 'Use easy language for EAL and SEN pupils: short sentences, everyday words, every key word defined, sentence starters for written answers, and step-by-step instructions. Keep the same content and rigour.',
  stretch: 'Add stretch and challenge: deeper "why" and "how" questions, links between ideas, and one extension task, while staying within these spec points.',
}

/** Asks AI to write content for the chosen spec points. Only spec wording and options are sent. */
export function makeWithAi(r: MakeRequest) {
  return askAi<Generated>({
    task: 'spec-content',
    input: {
      qualification: specLabel(r.spec),
      specPoints: r.points.map((p) => `${p.ref} ${p.title}`),
      kind: r.kind,
      level: r.level,
      lessonMinutes: r.minutes,
      questionCount: r.questionCount,
      focus: r.focus,
    },
    schema: GENERATED_SCHEMA,
    instructions: [
      'You are writing classroom resources for the specification points given (copied from the official specification).',
      'Teach exactly what these points require: stay within their scope, do not add other spec references, and do not claim anything is “on the spec” beyond them.',
      'Be accurate. If a point is ambiguous, keep to the safest common interpretation.',
      KIND_INSTRUCTIONS[r.kind](r),
      LEVEL_INSTRUCTIONS[r.level],
      r.focus ? 'Take the teacher’s "focus" into account.' : '',
      r.variation ? `This is alternative version ${r.variation + 1}: use different examples and questions.` : '',
    ]
      .filter(Boolean)
      .join(' '),
  })
}

const refs = (points: SpecPoint[]) => points.map((p) => p.ref).join(', ')

/** Turns the AI's answer into slides and a sheet. */
export function toContent(g: Generated, r: MakeRequest): MadeContent {
  const subtitle = `${specLabel(r.spec)} · ${refs(r.points)}`
  const keywordTable: Block[] = g.keywords.length
    ? [{ type: 'table', header: true, rows: [['Key word', 'Meaning'], ...g.keywords.map((k) => [k.term, k.definition])] }]
    : []

  const sections = g.sections.map((s) => {
    const blocks: Block[] = []
    if (s.text) blocks.push({ type: 'paragraph', text: s.text })
    if (s.bullets?.length) blocks.push({ type: 'bullets', items: s.bullets })
    s.questions?.forEach((q, i) => {
      blocks.push({ type: 'paragraph', text: `${i + 1}. ${q.question}${q.marks ? ` [${q.marks}]` : ''}` })
      blocks.push({ type: 'lines', count: Math.min(8, Math.max(2, (q.marks ?? 1) + 1)) })
    })
    return { heading: s.heading, blocks }
  })
  const answers = g.sections.flatMap((s) => (s.questions ?? []).filter((q) => q.answer).map((q) => `${q.question} → ${q.answer}${q.marks ? ` (${q.marks} marks)` : ''}`))

  const sheet: Sheet | undefined =
    sections.length || g.keywords.length
      ? {
          title: g.title,
          subtitle,
          sections: [
            ...(g.objectives.length ? [{ heading: 'We are learning to', blocks: [{ type: 'bullets' as const, items: g.objectives }] }] : []),
            ...(keywordTable.length ? [{ heading: 'Key words', blocks: keywordTable }] : []),
            ...sections,
            ...(g.misconceptions.length ? [{ heading: 'Watch out for', blocks: [{ type: 'bullets' as const, items: g.misconceptions }] }] : []),
            ...(answers.length ? [{ heading: r.kind === 'quiz' ? 'Mark scheme (teacher copy)' : 'Answers (teacher copy)', blocks: [{ type: 'numbered' as const, items: answers }] }] : []),
          ],
        }
      : undefined

  const slides: Slide[] = g.slides.map((s) => ({
    title: s.title,
    blocks: [...(s.points.length ? [{ type: 'bullets' as const, items: s.points }] : []), ...(s.question ? [{ type: 'callout' as const, text: s.question }] : [])],
    notes: s.notes || undefined,
    reveal: s.answer || undefined,
  }))
  if (slides.length && g.objectives.length && r.kind === 'lesson') {
    slides.unshift({ title: g.title, blocks: [{ type: 'paragraph', text: 'We are learning to:' }, { type: 'bullets', items: g.objectives }], notes: `Spec: ${subtitle}` })
  }
  return { kind: 'made', slides: slides.length ? slides : undefined, sheet, input: { request: { ...r, spec: undefined, specId: r.spec.id }, generated: g } }
}

/**
 * Works without AI or internet. Uses only the specification's own wording to lay out a
 * structure for the teacher to fill in: nothing about the subject is made up.
 */
export function outline(r: MakeRequest): MadeContent {
  const subtitle = `${specLabel(r.spec)} · ${refs(r.points)}`
  const kindLabel = KINDS.find((k) => k.id === r.kind)!.label
  const title = `${kindLabel}: ${r.points[0]?.title.slice(0, 60) ?? 'specification'}${r.points.length > 1 ? ' and more' : ''}`
  const prompts = (p: SpecPoint) => [`Explain: ${p.title}`, `Give an example linked to: ${p.title}`]

  if (r.kind === 'organiser') {
    return {
      kind: 'made',
      sheet: {
        title,
        subtitle,
        sections: [
          { heading: 'Specification points', blocks: [{ type: 'table', header: true, rows: [['Ref', 'What you need to know', 'Key facts'], ...r.points.map((p) => [p.ref, p.title, ''])] }] },
          { heading: 'Key words', blocks: [{ type: 'table', header: true, rows: [['Key word', 'Meaning'], ['', ''], ['', ''], ['', ''], ['', '']] }] },
          { heading: 'Watch out for', blocks: [{ type: 'lines', count: 3 }] },
        ],
      },
      input: { request: { ...r, spec: undefined, specId: r.spec.id }, outline: true },
    }
  }

  const sections = r.points.map((p) => ({
    heading: `${p.ref} ${p.title}`,
    blocks: r.kind === 'lesson' || r.kind === 'worksheet'
      ? [{ type: 'callout' as const, text: 'Explanation and example go here.' }, { type: 'numbered' as const, items: prompts(p) }, { type: 'lines' as const, count: 4 }]
      : [{ type: 'numbered' as const, items: prompts(p) }, { type: 'lines' as const, count: 3 }],
  }))
  const slides: Slide[] | undefined =
    r.kind === 'lesson' || r.kind === 'starter'
      ? [
          { title, blocks: [{ type: 'paragraph', text: 'We are learning to:' }, { type: 'bullets', items: r.points.map((p) => p.title) }], notes: `Spec: ${subtitle}` },
          ...r.points.map((p) => ({ title: `${p.ref} ${p.title}`, blocks: [{ type: 'callout' as const, text: prompts(p)[0] }], notes: 'Outline slide: add your explanation and example.' })),
        ]
      : undefined
  return { kind: 'made', slides, sheet: { title, subtitle, sections }, input: { request: { ...r, spec: undefined, specId: r.spec.id }, outline: true } }
}

/** Spec point ids stored on resources and lessons: "<specId>:<ref>". */
export const specPointId = (specId: string, ref: string) => `${specId}:${ref}`
