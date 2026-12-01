import { askAi } from '../../ai/aiStore'
import type { Schema } from '../../ai/schema'
import type { AiExtras } from './plan'

const str: Schema = { type: 'string', maxLength: 300 }

export const EMERGENCY_SCHEMA: Schema = {
  type: 'object',
  required: ['keywords', 'doNowQuestions', 'definitions', 'quizQuestions', 'bigQuestion'],
  properties: {
    keywords: { type: 'array', items: str, minItems: 6, maxItems: 12 },
    doNowQuestions: { type: 'array', items: str, minItems: 3, maxItems: 6 },
    definitions: {
      type: 'array',
      minItems: 4,
      maxItems: 10,
      items: { type: 'object', required: ['term', 'definition'], properties: { term: str, definition: str } },
    },
    quizQuestions: {
      type: 'array',
      minItems: 4,
      maxItems: 10,
      items: { type: 'object', required: ['question', 'answer'], properties: { question: str, answer: str } },
    },
    bigQuestion: str,
  },
}

/** Asks AI to improve the plan's content. Only the topic and key words are sent (via sanitiseForAI). */
export async function improveWithAi(topic: string, keywords: string[], minutes: number) {
  return askAi<AiExtras>({
    task: 'emergency-lesson',
    input: { topic, keywords, lessonMinutes: minutes },
    schema: EMERGENCY_SCHEMA,
    instructions:
      'Help a teacher run a no-technology cover lesson on this topic for secondary pupils. Give: 8–10 key words; 5 short do-now recall questions; key word definitions in plain, easy English (good for EAL pupils); 6 quiz questions with short answers; one big discussion question. Keep it accurate and suitable for the age group.',
  })
}
