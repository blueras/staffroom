import { act, fireEvent, render, screen } from '@testing-library/react'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { seedSetUpUser } from '../../test/setup'
import { useSettingsStore } from '../settings/settingsStore'
import { usePlannerStore } from './plannerStore'

beforeEach(async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }))
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  usePlannerStore.setState({ ready: false, classes: [], slots: [], events: [], lessons: [], tasks: [], bankHolidays: [] })
  await seedSetUpUser()
  await db.classes.put({ id: 'c1', code: '9X', yearGroup: '9', subject: 'ICT', colour: 'blue' })
  window.location.hash = '#/timetable'
})
afterEach(() => vi.restoreAllMocks())

describe('week pattern', () => {
  it('uses Week 1/2 names, fills Week 2 first, and copies it to Week 1', async () => {
    render(<App />)
    const twoWeeks = await screen.findByRole('radio', { name: 'Two weeks that take turns' })
    await act(async () => {
      fireEvent.click(twoWeeks)
    })
    fireEvent.change(screen.getByLabelText('What does your school call them?'), { target: { value: '12' } })
    const week2 = await screen.findByRole('radio', { name: 'Week 2' })
    await act(async () => {
      fireEvent.click(week2)
    })

    // The grid opens on the current week (Week 2), named the school's way.
    expect(await screen.findByRole('button', { name: 'Week 2', pressed: true })).toBeInTheDocument()
    await act(async () => {
      fireEvent.change(screen.getByLabelText('Monday P1'), { target: { value: 'class:c1' } })
    })
    expect((await db.timetableSlots.toArray()).map((s) => s.week)).toEqual(['B'])

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy Week 2 to Week 1' }))
    })
    expect(await screen.findByText(/Copied to Week 1/)).toBeInTheDocument()
    expect((await db.timetableSlots.toArray()).map((s) => s.week).sort()).toEqual(['A', 'B'])

    const saved = (await db.settings.get('main'))!
    expect(saved.weekLabels).toEqual({ A: '1', B: '2' })
    expect(saved.timetableMode).toBe('weekAB')
  })
})
