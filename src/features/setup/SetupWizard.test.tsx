import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'

const MONDAY = new Date('2026-11-02T08:00:00')

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(MONDAY)
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 200 }))
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  usePlannerStore.setState({ classes: [], slots: [], events: [], lessons: [], tasks: [], bankHolidays: [] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('setup wizard', () => {
  it('takes a brand-new user to a populated Today page', async () => {
    render(<App />)
    // New users land in setup.
    expect(await screen.findByRole('heading', { name: /Step 1 of 6: Welcome/ })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Your first name'), { target: { value: 'Alex' } })
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    // Step 2: subjects.
    fireEvent.click(await screen.findByRole('button', { name: 'Computer Science' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    // Step 3: no spec files yet, explained honestly.
    expect(await screen.findByText(/No exam specifications have been added/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Skip this step' }))

    // Step 4: a class and one timetabled lesson.
    fireEvent.change(await screen.findByLabelText('Class code'), { target: { value: '11CS' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add class' }))
    await screen.findByText('11CS', { selector: 'strong' })
    const classId = (await db.classes.toArray())[0].id
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Monday P1'), { target: { value: `class:${classId}` } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    // Step 5: pick a theme.
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: /Forest/ }))
    })
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    // Step 6: finish.
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Finish and go to Today' }))
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'Good morning, Alex' })).toBeInTheDocument()
    const lessons = screen.getByRole('region', { name: 'Today’s lessons' })
    expect(within(lessons).getByText('11CS')).toBeInTheDocument()
    expect(within(lessons).getByText('! Not planned')).toBeInTheDocument()

    const saved = (await db.settings.get('main'))!
    expect(saved).toMatchObject({ firstName: 'Alex', setupComplete: true, appThemeId: 'forest' })
    expect(saved.subjects).toContain('Computer Science')
  })

  it('can be skipped entirely', async () => {
    render(<App />)
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Skip setup for now' }))
    })
    expect(await screen.findByRole('heading', { level: 1, name: 'Good morning' })).toBeInTheDocument()
    expect((await db.settings.get('main'))?.setupComplete).toBe(true)
  })
})
