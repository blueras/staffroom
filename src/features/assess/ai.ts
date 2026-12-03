import { askAi } from '../../ai/aiStore'
import type { Schema } from '../../ai/schema'
import type { Analysis } from './analysis'
import { SKILLS } from './types'

export interface StrategyAdvice {
  summary: string
  priorities: { focus: string; why: string; strategies: string[]; activity: string }[]
  quickWins: string[]
}

const str: Schema = { type: 'string', maxLength: 600 }

/** Strategies tailored to this class's results. Sends spec wording + class percentages only. */
export function adviseWithAi(qualification: string, assessment: string, x: Analysis) {
  return askAi<StrategyAdvice>({
    task: 'assessment-strategies',
    input: {
      qualification,
      assessment,
      overall: x.overall,
      specPoints: x.bySpecPoint.map((p) => `${p.key} ${p.label}: ${p.percent}%`),
      skills: x.bySkill.map((s) => `${SKILLS.find((k) => k.id === s.key)?.label ?? s.key}: ${s.percent}%`),
    },
    schema: {
      type: 'object',
      required: ['summary', 'priorities', 'quickWins'],
      properties: {
        summary: { type: 'string', maxLength: 1200 },
        priorities: {
          type: 'array',
          maxItems: 5,
          items: {
            type: 'object',
            required: ['focus', 'why', 'strategies', 'activity'],
            properties: { focus: str, why: str, strategies: { type: 'array', items: str, maxItems: 5 }, activity: str },
          },
        },
        quickWins: { type: 'array', items: str, maxItems: 5 },
      },
    },
    instructions:
      'These are whole-class results from an assessment: the class average as a percentage for each specification point and each skill type. Write a short, practical plan for the teacher: a 2–3 sentence summary, the 2–4 most important priorities (each naming the spec point or skill, why it matters given the numbers, 2–3 specific classroom strategies, and one ready-to-use activity idea), and 3 quick wins for next lesson. Base everything on these numbers and the spec wording. British English, plain and encouraging.',
  })
}
