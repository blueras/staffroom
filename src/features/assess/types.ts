/**
 * Assessments and class results. CLASS-LEVEL ONLY (CLAUDE.md rule 1): a result stores the class's
 * average mark per question and how many pupils sat it. Nothing about any individual pupil is ever kept.
 */
export type Skill = 'recall' | 'understanding' | 'application' | 'analysis' | 'extended'

export const SKILLS: { id: Skill; label: string }[] = [
  { id: 'recall', label: 'Recall' },
  { id: 'understanding', label: 'Understanding' },
  { id: 'application', label: 'Application' },
  { id: 'analysis', label: 'Analysis and evaluation' },
  { id: 'extended', label: 'Extended writing' },
]

export interface AssessmentQuestion {
  id: string
  /** As printed on the paper, e.g. "1a" or "Q3". */
  label: string
  maxMarks: number
  /** Spec point refs this question tests (from the assessment's spec). */
  specRefs: string[]
  skill: Skill
}

export interface Assessment {
  id: string
  title: string
  specId?: string
  questions: AssessmentQuestion[]
  createdAt: string
  updatedAt: string
}

export interface ClassResult {
  id: string
  assessmentId: string
  classId: string
  /** When the class sat it. */
  date: string
  /** Class average mark for each question id. */
  averages: Record<string, number>
  /** How many pupils sat it (a number only). */
  sat?: number
  method: 'averages' | 'pasted'
  createdAt: string
}

/** A scheme of work: spec points grouped into blocks (e.g. half terms) for one class. */
export interface Scheme {
  id: string
  classId: string
  specId: string
  blocks: { id: string; name: string; refs: string[] }[]
  updatedAt: string
}
