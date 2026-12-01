import { PRESETS } from '../themes/presets'
import { boardState, formatClock, randomTeams, slidesFor } from './board'

const slides = [
  { title: 'Q1', blocks: [{ type: 'paragraph' as const, text: 'What is 1 + 1 in binary?' }], notes: 'PRIVATE: ask Y in row 2', reveal: '10' },
  { title: 'Q2', blocks: [] },
]

describe('what reaches the board', () => {
  it('never includes speaker notes', () => {
    const s = boardState({ title: 'Quiz', theme: PRESETS[0], slides, index: 0, revealed: true, tool: null })
    expect(JSON.stringify(s)).not.toContain('PRIVATE')
    expect(s.slide?.notes).toBeUndefined()
  })

  it('only sends the answer once revealed', () => {
    const hidden = boardState({ title: 'Quiz', theme: PRESETS[0], slides, index: 0, revealed: false, tool: null })
    expect(JSON.stringify(hidden)).not.toContain('"10"')
    expect(hidden.slide?.reveal).toBe('')
    const shown = boardState({ title: 'Quiz', theme: PRESETS[0], slides, index: 0, revealed: true, tool: null })
    expect(shown.slide?.reveal).toBe('10')
  })

  it('turns an imported PowerPoint into text slides', () => {
    const r = { type: 'slides', content: { kind: 'imported', pages: ['Binary\nBits\nBytes', ''], fileId: 'f', hash: 'h' } } as never
    expect(slidesFor(r)).toEqual([
      { title: 'Binary', blocks: [{ type: 'bullets', items: ['Bits', 'Bytes'] }] },
      { title: 'Slide 2', blocks: [] },
    ])
  })
})

describe('board tools', () => {
  it('makes even random teams using every pupil number once', () => {
    const teams = randomTeams(29, 6)
    expect(teams).toHaveLength(6)
    expect(teams.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: 29 }, (_, i) => i + 1))
    const sizes = teams.map((t) => t.length)
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
  })

  it('formats the timer', () => {
    expect(formatClock(90_000)).toBe('1:30')
    expect(formatClock(4_100)).toBe('0:05')
  })
})
