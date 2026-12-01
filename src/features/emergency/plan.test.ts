import { blockText } from '../../data/content'
import { buildEmergencyLesson, keywordsFrom, timings } from './plan'

const text = (c: ReturnType<typeof buildEmergencyLesson>) =>
  JSON.stringify(c.sheet!.sections.flatMap((s) => [s.heading, ...s.blocks.map(blockText)]))

describe('emergency lesson', () => {
  it('splits the lesson so the timings add up', () => {
    for (const m of [30, 45, 50, 60, 90, 100]) {
      const t = timings(m)
      expect(t.reduce((a, b) => a + b, 0)).toBe(Math.round(m / 5) * 5)
      expect(Math.min(...t)).toBeGreaterThanOrEqual(5)
    }
  })

  it('makes a no-tech plan with no internet, using the key words', () => {
    const plan = buildEmergencyLesson({ topic: 'Binary numbers', keywords: ['bit', 'byte', 'nibble', 'denary'], minutes: 60, className: '10D', variant: 0 })
    expect(plan.sheet!.title).toBe('Emergency lesson: Binary numbers')
    expect(plan.sheet!.subtitle).toBe('10D · 60 minutes · no tech needed')
    const t = text(plan)
    expect(t).toContain('No computers or projector needed')
    expect(t).toContain('5-4-3-2-1')
    expect(t).toContain('card sort')
    expect(t).toContain('think-pair-share')
    expect(t).toContain('nibble')
    expect(plan.slides!.length).toBeGreaterThan(3)
    expect(plan.slides!.every((s) => s.notes)).toBe(true)
  })

  it('offers different activities from the bank', () => {
    const names = [0, 1, 2].map((variant) =>
      buildEmergencyLesson({ topic: 'Loops', keywords: ['for', 'while'], minutes: 60, variant }).sheet!.sections.map((s) => s.heading).join('|'),
    )
    expect(new Set(names).size).toBe(3)
    expect(names.join()).toMatch(/odd one out/)
    expect(names.join()).toMatch(/diamond 9/)
    expect(names.join()).toMatch(/quiz-quiz-trade/)
    expect(names.join()).toMatch(/exit ticket/)
  })

  it('uses AI extras when it has them', () => {
    const plan = buildEmergencyLesson({
      topic: 'Loops',
      keywords: [],
      minutes: 60,
      variant: 0,
      ai: {
        keywords: ['iteration', 'condition'],
        doNowQuestions: ['What is a loop?'],
        definitions: [{ term: 'iteration', definition: 'repeating steps' }],
        bigQuestion: 'When should you use a loop?',
      },
    })
    const t = text(plan)
    expect(t).toContain('What is a loop?')
    expect(t).toContain('repeating steps')
    expect(t).toContain('When should you use a loop?')
  })

  it('guesses key words from the topic when none are given', () => {
    expect(keywordsFrom('Introduction to logic gates and Boolean algebra', [])).toEqual(['logic', 'gates', 'Boolean', 'algebra'])
  })
})
