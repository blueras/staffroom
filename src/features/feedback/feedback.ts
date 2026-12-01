import { askAi } from '../../ai/aiStore'
import type { Schema } from '../../ai/schema'
import type { MadeContent, Sheet, Slide } from '../../data/content'

export interface Misconception {
  mistake: string
  correction: string
}

/** The feedback form. Class-level only: no pupil names, ever. */
export interface FeedbackInput {
  classCode?: string
  assessment: string
  topic: string
  strengths: string[]
  misconceptions: Misconception[]
  modelQuestion: string
  modelAnswer: string
  fixIt: string[]
}

export const lines = (text: string) => text.split('\n').map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean)

/** Suggested "fix it" tasks from the mistakes, used when the teacher hasn't written any. */
export function suggestFixIt(ms: Misconception[]): string[] {
  return ms
    .filter((m) => m.mistake.trim())
    .slice(0, 3)
    .map((m) => `Find where you made this mistake: “${m.mistake.trim()}”. Rewrite it correctly${m.correction ? ' using the correction' : ''}.`)
}

export function buildFeedback(i: FeedbackInput): MadeContent {
  const ms = i.misconceptions.filter((m) => m.mistake.trim())
  const fix = i.fixIt.length ? i.fixIt : suggestFixIt(ms)
  const title = `Whole-class feedback: ${i.assessment || i.topic || 'assessment'}`
  const subtitle = [i.classCode, i.topic].filter(Boolean).join(' · ')

  const sheet: Sheet = {
    title,
    subtitle: subtitle || undefined,
    sections: [
      { heading: 'What went well', blocks: [{ type: 'bullets', items: i.strengths.length ? i.strengths : ['(add strengths)'] }] },
      {
        heading: 'Common misconceptions',
        blocks: [{ type: 'table', header: true, rows: [['Mistake', 'Correction'], ...(ms.length ? ms.map((m) => [m.mistake, m.correction]) : [['(add mistakes)', '']])] }],
      },
      ...(i.modelQuestion || i.modelAnswer
        ? [
            {
              heading: 'Model answer',
              blocks: [
                ...(i.modelQuestion ? [{ type: 'callout' as const, text: i.modelQuestion }] : []),
                ...(i.modelAnswer ? [{ type: 'paragraph' as const, text: i.modelAnswer }] : []),
              ],
            },
          ]
        : []),
      {
        heading: 'Fix it',
        blocks: fix.flatMap((t, n) => [{ type: 'paragraph' as const, text: `${n + 1}. ${t}` }, { type: 'lines' as const, count: 3 }]),
      },
    ],
  }

  const slides: Slide[] = [
    { title: 'What went well', blocks: [{ type: 'bullets', items: i.strengths.length ? i.strengths : ['(add strengths)'] }] },
    ...ms.map((m, n) => ({
      title: `Misconception ${n + 1}`,
      blocks: [{ type: 'callout' as const, text: m.mistake }],
      reveal: m.correction || undefined,
      notes: 'Ask pupils why this is wrong before revealing the correction.',
    })),
    ...(i.modelQuestion || i.modelAnswer
      ? [{ title: 'Model answer', blocks: i.modelQuestion ? [{ type: 'callout' as const, text: i.modelQuestion }] : [], reveal: i.modelAnswer || undefined }]
      : []),
    { title: 'Fix it', blocks: [{ type: 'numbered', items: fix.length ? fix : ['(add a task)'] }], notes: 'Give 10–15 minutes. Pupils work in a different colour pen.' },
  ]
  return { kind: 'made', sheet, slides, input: i }
}

const str: Schema = { type: 'string', maxLength: 500 }

export interface FeedbackAi {
  misconceptions: Misconception[]
  modelQuestion: string
  modelAnswer: string
  fixIt: string[]
}

/** Drafts corrections, a model answer and fix-it tasks. Only topic, assessment and the bullet points are sent. */
export function draftFeedbackWithAi(i: FeedbackInput) {
  return askAi<FeedbackAi>({
    task: 'feedback',
    input: {
      topic: i.topic,
      assessment: i.assessment,
      strengths: i.strengths,
      mistakes: i.misconceptions.map((m) => m.mistake).filter(Boolean),
    },
    schema: {
      type: 'object',
      required: ['misconceptions', 'modelQuestion', 'modelAnswer', 'fixIt'],
      properties: {
        misconceptions: {
          type: 'array',
          maxItems: 10,
          items: { type: 'object', required: ['mistake', 'correction'], properties: { mistake: str, correction: str } },
        },
        modelQuestion: str,
        modelAnswer: { type: 'string', maxLength: 1500 },
        fixIt: { type: 'array', items: str, minItems: 2, maxItems: 3 },
      },
    },
    instructions:
      'A teacher is giving whole-class feedback after an assessment. For each common mistake, write a short, clear correction (keep the mistake wording). Then write one exam-style question on the topic with a model answer, and 2–3 short "fix it" tasks pupils can do in class to correct these mistakes. Plain English, suitable for pupils including EAL learners.',
  })
}
