import type { Band } from './analysis'
import type { Skill } from './types'

/**
 * Built-in, offline teaching strategies for weak areas, by skill type. General classroom practice,
 * not curriculum content. AI can tailor these to the specific results when online.
 */
export const SKILL_STRATEGIES: Record<Skill, string[]> = {
  recall: [
    'Spaced retrieval: short low-stakes quizzes on these points in the next 3–4 lessons.',
    'Key word flash cards and a knowledge organiser for revision at home.',
    'Start lessons with a 5-question retrieval starter mixing old and new points.',
  ],
  understanding: [
    'Re-explain with a different model or analogy, then check with a hinge question.',
    'Ask pupils to explain the idea to a partner, then write it in their own words.',
    'Use “odd one out” and “true or false, and why?” tasks to surface misconceptions.',
  ],
  application: [
    'Live-model a worked example, thinking aloud, then fade the steps (we do, you do).',
    'Give unfamiliar contexts for the same idea: “Where else does this apply?”',
    'Use a short practice set that moves from scaffolded to independent questions.',
  ],
  analysis: [
    'Model how to compare and judge: show a strong answer and unpick why it works.',
    'Use sentence starters for evaluation (“This suggests…”, “However…”, “Overall…”).',
    'Practise ranking or diamond 9 tasks, then justify the top and bottom choices.',
  ],
  extended: [
    'Deconstruct a model answer against the mark scheme, then co-write one as a class.',
    'Plan answers with a simple structure (point, explain, example) before writing.',
    'Timed paragraph practice with whole-class feedback on one common improvement.',
  ],
}

export const BAND_ADVICE: Record<Band, string> = {
  gap: 'Reteach: plan a short lesson or a starter sequence on these points.',
  developing: 'Consolidate: more practice and retrieval, then check again.',
  secure: 'Maintain: occasional retrieval, and stretch questions for confident pupils.',
}

export function strategiesFor(skill: Skill, b: Band): string[] {
  if (b === 'secure') return [BAND_ADVICE.secure]
  return [BAND_ADVICE[b], ...SKILL_STRATEGIES[skill].slice(0, b === 'gap' ? 3 : 2)]
}
