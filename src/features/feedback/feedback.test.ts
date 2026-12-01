import { blockText } from '../../data/content'
import { buildFeedback, lines, suggestFixIt } from './feedback'

const input = {
  classCode: '11CS',
  assessment: 'Mock paper 1',
  topic: 'Networks',
  strengths: ['Good use of key terms', 'Clear diagrams'],
  misconceptions: [
    { mistake: 'A router and a switch are the same', correction: 'A switch connects devices on one network; a router joins networks.' },
    { mistake: 'Bandwidth is speed', correction: '' },
  ],
  modelQuestion: 'Describe the role of a router.',
  modelAnswer: 'A router forwards packets between networks using IP addresses.',
  fixIt: [],
}

describe('whole-class feedback', () => {
  it('builds a sheet with all four parts', () => {
    const c = buildFeedback(input)
    expect(c.sheet!.title).toBe('Whole-class feedback: Mock paper 1')
    expect(c.sheet!.subtitle).toBe('11CS · Networks')
    expect(c.sheet!.sections.map((s) => s.heading)).toEqual(['What went well', 'Common misconceptions', 'Model answer', 'Fix it'])
    const all = c.sheet!.sections.flatMap((s) => s.blocks.map(blockText)).join('\n')
    expect(all).toContain('a router joins networks')
    expect(all).toContain('forwards packets')
  })

  it('makes slides with corrections and the model answer hidden until revealed', () => {
    const c = buildFeedback(input)
    const m1 = c.slides!.find((s) => s.title === 'Misconception 1')!
    expect(m1.reveal).toContain('router joins networks')
    expect(c.slides!.find((s) => s.title === 'Model answer')?.reveal).toContain('forwards packets')
  })

  it('suggests 2–3 fix-it tasks from the mistakes when none are written', () => {
    expect(suggestFixIt(input.misconceptions)).toHaveLength(2)
    expect(buildFeedback(input).slides!.at(-1)!.blocks[0]).toMatchObject({ type: 'numbered' })
  })

  it('reads bullet points typed one per line', () => {
    expect(lines('- one\n• two\n\n three ')).toEqual(['one', 'two', 'three'])
  })
})
