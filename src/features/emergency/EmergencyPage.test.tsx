import { act, fireEvent, render, screen } from '@testing-library/react'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { seedSetUpUser } from '../../test/setup'
import { useLibraryStore } from '../library/libraryStore'
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'

beforeEach(async () => {
  // Wifi off: no network at all, and the browser says it's offline.
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  useLibraryStore.setState({ resources: [] })
  usePlannerStore.setState({ classes: [], slots: [], events: [], lessons: [], tasks: [], bankHolidays: [] })
  await seedSetUpUser()
  await db.classes.put({ id: 'c1', code: '8B', yearGroup: '8', subject: 'ICT', colour: 'blue' })
})
afterEach(() => vi.restoreAllMocks())

describe('emergency lesson page', () => {
  it('makes, saves and links a plan with wifi off', async () => {
    window.location.hash = '#/emergency?classId=c1&topic=Spreadsheets&date=2026-11-04&period=2'
    render(<App />)
    expect(await screen.findByDisplayValue('Spreadsheets')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Key words/), { target: { value: 'cell, formula, function, range' } })
    fireEvent.click(screen.getByRole('button', { name: 'Make the plan' }))

    expect(await screen.findByRole('heading', { name: 'Emergency lesson: Spreadsheets' })).toBeInTheDocument()
    expect(screen.getByText('8B · 60 minutes · no tech needed')).toBeInTheDocument()
    expect(screen.getByText(/Improve with AI: needs internet and an AI key/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Try different activities' }))
    expect(screen.getAllByText(/diamond 9/i).length).toBeGreaterThan(0)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save and link to the lesson' }))
    })
    expect(await screen.findByText(/Saved to your Library and linked/)).toBeInTheDocument()
    const [saved] = await db.resources.toArray()
    expect(saved).toMatchObject({ type: 'emergency', title: 'Emergency lesson: Spreadsheets', classIds: ['c1'], aiDraft: false })
    const [lesson] = await db.lessons.toArray()
    expect(lesson).toMatchObject({ date: '2026-11-04', period: 2, status: 'ready', resourceIds: [saved.id] })
  })
})
