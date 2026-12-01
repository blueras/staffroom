import { act, fireEvent, render, screen } from '@testing-library/react'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { seedSetUpUser } from '../../test/setup'
import { useLibraryStore } from '../library/libraryStore'
import { useSettingsStore } from '../settings/settingsStore'

const sent: unknown[] = []

beforeEach(async () => {
  sent.length = 0
  vi.spyOn(BroadcastChannel.prototype, 'postMessage').mockImplementation((m: unknown) => {
    sent.push(m)
  })
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }))
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  useLibraryStore.setState({ resources: [] })
  await seedSetUpUser()
  await db.resources.put({
    id: 'r1',
    type: 'slides',
    title: 'Binary quiz',
    tags: [],
    classIds: [],
    topic: 'Binary',
    specPointIds: [],
    themeId: '',
    content: {
      kind: 'made',
      slides: [
        { title: 'Question 1', blocks: [{ type: 'paragraph', text: 'What is 1 + 1 in binary?' }], notes: 'SECRET NOTE', reveal: '10' },
        { title: 'Question 2', blocks: [{ type: 'paragraph', text: 'What is a byte?' }] },
      ],
    },
    version: 1,
    createdAt: 'x',
    updatedAt: 'x',
    aiDraft: false,
    imageCredits: [],
  })
  window.location.hash = '#/present?id=r1'
})
afterEach(() => vi.restoreAllMocks())

describe('presenter mode', () => {
  it('shows notes to the teacher but never sends them to the board', async () => {
    render(<App />)
    expect(await screen.findByText('SECRET NOTE')).toBeInTheDocument()
    // No app menu in presenter mode.
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()

    await act(async () => {
      fireEvent.keyDown(window, { key: 'r' })
    })
    await act(async () => {
      fireEvent.keyDown(window, { key: 'ArrowRight' })
    })
    expect(screen.getByText(/slide 2 of 2/)).toBeInTheDocument()

    const all = JSON.stringify(sent)
    expect(all).toContain('What is 1 + 1 in binary?')
    expect(all).toContain('What is a byte?')
    expect(all).not.toContain('SECRET NOTE')
  })

  it('the pupil view has no menus and waits for the presenter', async () => {
    window.location.hash = '#/board'
    render(<App />)
    expect(await screen.findByText('Waiting for the presenter…')).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(sent).toContainEqual({ type: 'hello' })
  })
})
