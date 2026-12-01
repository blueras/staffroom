import { act, fireEvent, render, screen } from '@testing-library/react'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { seedSetUpUser } from '../../test/setup'
import { useLibraryStore } from '../library/libraryStore'
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'

beforeEach(async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }))
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  useLibraryStore.setState({ resources: [] })
  usePlannerStore.setState({ classes: [], slots: [], events: [], lessons: [], tasks: [], bankHolidays: [] })
  await seedSetUpUser()
  await db.classes.put({ id: 'c1', code: '11CS', yearGroup: '11', subject: 'Computer Science', colour: 'blue' })
  window.location.hash = '#/feedback'
})
afterEach(() => vi.restoreAllMocks())

describe('whole-class feedback page', () => {
  it('builds an editable preview, saves it, and reopens it for editing', async () => {
    render(<App />)
    fireEvent.change(await screen.findByLabelText('Assessment'), { target: { value: 'Mock 1' } })
    fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'Networks' } })
    fireEvent.change(screen.getByLabelText(/What went well/), { target: { value: 'Key terms used well' } })
    fireEvent.change(screen.getByLabelText('Mistake 1'), { target: { value: 'Switch = router' } })
    fireEvent.change(screen.getByLabelText('Correction'), { target: { value: 'A router joins networks' } })

    expect(screen.getByRole('heading', { name: 'Whole-class feedback: Mock 1' })).toBeInTheDocument()
    expect(screen.getAllByText('A router joins networks').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Download PowerPoint' })).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save to Library' }))
    })
    const [r] = await db.resources.toArray()
    expect(r).toMatchObject({ type: 'feedback', title: 'Whole-class feedback: Mock 1' })

    await act(async () => {
      window.location.hash = `#/feedback?id=${r.id}`
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(await screen.findByDisplayValue('Switch = router')).toBeInTheDocument()
  })
})
