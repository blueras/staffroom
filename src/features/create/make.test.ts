import { blockText } from '../../data/content'
import { db } from '../../data/db'
import { sanitiseForAI } from '../../ai/sanitise'
import { useAiStore } from '../../ai/aiStore'
import type { Spec } from '../specs/types'
import { withChildren } from '../specs/specStore'
import { makeWithAi, outline, toContent, type Generated, type MakeRequest } from './make'

const spec: Spec = {
  id: 'spec1',
  board: 'Board',
  qualification: 'GCSE Subject',
  code: 'S1',
  source: 'user',
  points: [
    { id: '1', ref: '1', title: 'Area one' },
    { id: '1.1', ref: '1.1', title: 'First idea', parentRef: '1' },
    { id: '1.2', ref: '1.2', title: 'Second idea', parentRef: '1' },
    { id: '2', ref: '2', title: 'Area two' },
  ],
}
const req = (kind: MakeRequest['kind']): MakeRequest => ({
  kind,
  level: 'standard',
  spec,
  points: withChildren(spec, ['1']),
  minutes: 60,
  questionCount: 10,
  focus: '',
  variation: 0,
})

const generated: Generated = {
  title: 'First and second ideas',
  objectives: ['Describe the first idea'],
  keywords: [{ term: 'Term', definition: 'Meaning' }],
  slides: [{ title: 'Check', points: ['A point'], notes: 'Ask the class', question: 'What is it?', answer: 'This' }],
  sections: [{ heading: 'Questions', questions: [{ question: 'Explain X', marks: 2, answer: 'Because Y' }] }],
  misconceptions: ['Thinking X is Z'],
}

describe('choosing spec points', () => {
  it('includes everything under a chosen point', () => {
    expect(withChildren(spec, ['1']).map((p) => p.ref)).toEqual(['1', '1.1', '1.2'])
  })
})

describe('what is sent to AI', () => {
  it('is only spec wording and options, never class or personal details', () => {
    const r = sanitiseForAI(
      'spec-content',
      { qualification: 'Board GCSE Subject (S1)', specPoints: ['1.1 First idea'], kind: 'lesson', classCode: '10D', notes: 'x', focus: 'for 10D with Sam' },
      { classCodes: ['10D'], personalWords: ['Sam'] },
    )
    expect(r.input).toEqual({ qualification: 'Board GCSE Subject (S1)', specPoints: ['1.1 First idea'], kind: 'lesson', focus: 'for with' })
  })

  it('asks for content limited to the chosen points', async () => {
    let body = ''
    await db.aiProviders.clear()
    await db.aiCache.clear()
    await useAiStore.getState().save({ id: 'p', name: 'Test', baseUrl: 'https://x.example/v1', apiKey: 'k', model: 'm', enabled: true, priority: 1 })
    const fetchMock = vi.fn(async (_u: string, init: RequestInit) => {
      body = String(init.body)
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(generated) } }] }))
    })
    vi.stubGlobal('fetch', fetchMock)
    const draft = await makeWithAi(req('lesson'))
    vi.unstubAllGlobals()
    expect(draft.value.title).toBe('First and second ideas')
    expect(body).toContain('1.1 First idea')
    expect(body).toContain('stay within their scope')
    expect(body).not.toContain('Area two')
  })
})

describe('turning answers into resources', () => {
  it('makes slides with notes and answers, and a sheet with a mark scheme', () => {
    const c = toContent(generated, req('quiz'))
    expect(c.sheet!.subtitle).toBe('Board GCSE Subject (S1) · 1, 1.1, 1.2')
    expect(c.sheet!.sections.map((s) => s.heading)).toEqual(['We are learning to', 'Key words', 'Questions', 'Watch out for', 'Mark scheme (teacher copy)'])
    expect(c.slides![0]).toMatchObject({ notes: 'Ask the class', reveal: 'This' })
    const text = c.sheet!.sections.flatMap((s) => s.blocks.map(blockText)).join('\n')
    expect(text).toContain('Explain X [2]')
    expect(text).toContain('Because Y')
  })

  it('without AI, makes an outline using only the spec’s own words', () => {
    const c = outline(req('lesson'))
    const text = [...c.sheet!.sections.flatMap((s) => [s.heading, ...s.blocks.map(blockText)]), ...c.slides!.flatMap((s) => [s.title, ...s.blocks.map(blockText)])].join('\n')
    expect(text).toContain('1.1 First idea')
    expect(text).not.toContain('Area two')
    // Only the spec titles plus fixed scaffolding words appear.
    const scaffold = /^(Explain: |Give an example linked to: |Explanation and example go here\.|We are learning to:|Lesson: |[\d.]+ )/
    for (const line of text.split('\n').filter(Boolean)) {
      const stripped = line.replace(scaffold, '').replace(/ and more$/, '')
      expect(['Area one', 'First idea', 'Second idea'].some((t) => stripped.includes(t)) || scaffold.test(line)).toBe(true)
    }
  })

  it('makes a knowledge organiser outline as a table to fill', () => {
    const c = outline(req('organiser'))
    expect(c.sheet!.sections[0].blocks[0]).toMatchObject({ type: 'table' })
    expect(c.slides).toBeUndefined()
  })
})
