import { act, fireEvent, render, screen } from '@testing-library/react'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { seedSetUpUser } from '../../test/setup'
import { useAiStore } from '../../ai/aiStore'
import { useLibraryStore } from '../library/libraryStore'
import { useSettingsStore } from '../settings/settingsStore'
import { useSpecStore } from '../specs/specStore'

const generated = {
  title: 'Lesson on the first idea',
  objectives: ['Describe the first idea'],
  keywords: [{ term: 'Word', definition: 'Meaning' }],
  slides: [{ title: 'Starter', points: ['Recall'], notes: 'Teacher note', question: 'Q?', answer: 'A' }],
  sections: [{ heading: 'Tasks', questions: [{ question: 'Explain it', marks: 2, answer: 'Answer' }] }],
  misconceptions: [],
}

beforeEach(async () => {
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  useLibraryStore.setState({ resources: [] })
  useSpecStore.setState({ specs: [], loaded: false })
  useAiStore.setState({ providers: [] })
  await Promise.all([db.aiProviders.clear(), db.aiCache.clear()])
  await seedSetUpUser()
})
afterEach(() => vi.restoreAllMocks())

describe('specifications and create from spec', () => {
  it('adds a spec from pasted text, then creates an AI lesson from chosen points', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const u = String(url)
      if (u.includes('/chat/completions')) return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(generated) } }] }))
      return new Response('[]', { status: u.includes('specs/index.json') ? 200 : 404 })
    })
    await db.aiProviders.put({ id: 'p', name: 'Test AI', baseUrl: 'https://ai.example/v1', apiKey: 'k', model: 'm', enabled: true, priority: 1 })

    window.location.hash = '#/specs'
    const view = render(<App />)
    fireEvent.change(await screen.findByLabelText(/Or paste the subject content/), {
      target: { value: '1 Area one\n1.1 First idea\n1.2 Second idea\n2 Area two' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Find the points' }))
    expect(await screen.findByText(/Check before saving \(4 points\)/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Exam board'), { target: { value: 'Board' } })
    fireEvent.change(screen.getByLabelText('Qualification'), { target: { value: 'GCSE Subject' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save specification' }))
    })
    expect(await screen.findByText(/Saved Board GCSE Subject with 4 points/)).toBeInTheDocument()
    const [spec] = await db.specs.toArray()
    view.unmount()

    window.location.hash = `#/create?spec=${spec.id}`
    render(<App />)
    fireEvent.click(await screen.findByRole('checkbox', { name: /1\.1 First idea/ }))
    fireEvent.click(screen.getByRole('button', { name: /Create with AI/ }))
    expect(await screen.findByText('! AI draft')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { name: 'Lesson on the first idea' }).length).toBeGreaterThan(1)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save to Library' }))
    })
    const [r] = await db.resources.toArray()
    expect(r).toMatchObject({ aiDraft: true, specPointIds: [`${spec.id}:1.1`], type: 'slides' })
  })

  it('makes an outline with no AI and no internet', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'))
    await db.specs.put({ id: 's', board: 'B', qualification: 'Q', code: 'C', source: 'user', points: [{ id: '1', ref: '1', title: 'Only point' }] })
    window.location.hash = '#/create?spec=s&points=1&kind=worksheet'
    render(<App />)
    expect(await screen.findByText(/Create with AI: needs internet and an AI key/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Make an outline (no AI)' }))
    expect(await screen.findByRole('heading', { name: /1 Only point/ })).toBeInTheDocument()
  })
})
