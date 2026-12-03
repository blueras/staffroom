/**
 * THE gate for everything sent to AI (CLAUDE.md rule 2). Only topic and subject text goes out.
 * Each task has an allow-list of fields; everything else is dropped. Text is scrubbed of
 * class codes, the user's name, email addresses, phone numbers and web links, and kept short.
 */
export type AiTask = 'emergency-lesson' | 'feedback' | 'spec-content' | 'assessment-strategies' | 'test'

const ALLOWED: Record<AiTask, string[]> = {
  'emergency-lesson': ['topic', 'keywords', 'lessonMinutes'],
  // Mistakes and strengths are descriptions of the subject ("thinks 1 + 1 = 2 in binary"), never names.
  feedback: ['topic', 'assessment', 'strengths', 'mistakes'],
  // Spec wording (from official documents) and what to make: no class, pupil or personal details.
  'spec-content': ['qualification', 'specPoints', 'kind', 'level', 'lessonMinutes', 'questionCount', 'focus'],
  // Class-level percentages per spec point and skill, with spec wording (owner approved, Dec 2026).
  // Never names, class codes or anything about an individual pupil.
  'assessment-strategies': ['qualification', 'assessment', 'specPoints', 'skills', 'overall'],
  test: ['topic'],
}

export interface SanitiseContext {
  /** The user's class codes, e.g. ["10D", "12CS"]. */
  classCodes: string[]
  /** Personal words to remove, e.g. the user's first name. */
  personalWords: string[]
}

export interface Sanitised {
  input: Record<string, string | number | string[]>
  /** What was taken out, so the UI can say so. */
  removed: string[]
}

const MAX_TEXT = 400
const MAX_ITEMS = 20

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function sanitiseForAI(task: AiTask, raw: Record<string, unknown>, ctx: SanitiseContext): Sanitised {
  const removed = new Set<string>()
  const words = [
    ...ctx.classCodes.filter(Boolean).map((c) => ({ re: new RegExp(`(?<![\\w])${escape(c)}(?![\\w])`, 'gi'), what: 'class codes' })),
    ...ctx.personalWords
      .filter((w) => w.trim().length > 1)
      .map((w) => ({ re: new RegExp(`(?<![\\w])${escape(w.trim())}(?![\\w])`, 'gi'), what: 'your name' })),
  ]

  const clean = (text: string): string => {
    let t = text
    const rules: [RegExp, string][] = [
      [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, 'email addresses'],
      [/\b(https?:\/\/|www\.)\S+/gi, 'web links'],
      [/(\+44\s?|\b0)\d{2,4}[\s-]?\d{3,4}[\s-]?\d{3,4}\b/g, 'phone numbers'],
    ]
    for (const [re, what] of rules) {
      if (re.test(t)) removed.add(what)
      t = t.replace(re, ' ')
    }
    for (const { re, what } of words) {
      if (re.test(t)) removed.add(what)
      t = t.replace(re, ' ')
    }
    return t.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT)
  }

  const input: Sanitised['input'] = {}
  for (const key of ALLOWED[task]) {
    const v = raw[key]
    if (typeof v === 'string') {
      const c = clean(v)
      if (c) input[key] = c
    } else if (typeof v === 'number' && Number.isFinite(v)) {
      input[key] = v
    } else if (Array.isArray(v)) {
      const items = v.filter((x): x is string => typeof x === 'string').map(clean).filter(Boolean).slice(0, MAX_ITEMS)
      if (items.length) input[key] = items
    }
  }
  for (const key of Object.keys(raw)) if (!ALLOWED[task].includes(key)) removed.add(`other details (${key})`)
  return { input, removed: [...removed] }
}
