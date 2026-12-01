import { act, fireEvent, render, screen } from '@testing-library/react'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { seedSetUpUser } from '../../test/setup'
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'

async function openTodayAt(iso: string) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(iso))
  render(<App />)
  await screen.findByRole('heading', { level: 1, name: /^Good/ })
  await act(async () => {
    await new Promise((r) => setTimeout(r, 50))
  })
}

beforeEach(async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }))
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  usePlannerStore.setState({ ready: false, classes: [], slots: [], events: [], lessons: [], tasks: [], bankHolidays: [] })
  await seedSetUpUser()
  await db.classes.put({ id: 'c', code: '7C', yearGroup: '7', subject: 'ICT', colour: 'blue' })
  await db.timetableSlots.bulkPut([1, 2, 3, 4, 5].map((day) => ({ id: `s${day}`, week: 'both' as const, day: day as 1, period: 1, start: '08:50', end: '09:50', classId: 'c', type: 'lesson' as const })))
  window.location.hash = '#/today'
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('morning brief and wrap-up on Today', () => {
  it('shows the morning brief on a school day, and hides it once dismissed', async () => {
    await openTodayAt('2026-11-02T07:40:00')
    expect(screen.getByRole('heading', { name: 'Your morning brief' })).toBeInTheDocument()
    expect(screen.getByText(/Not ready yet: P1 7C/)).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /hide the morning brief/ }))
    })
    expect(screen.queryByRole('heading', { name: 'Your morning brief' })).not.toBeInTheDocument()
    expect((await db.meta.get('briefDismissed'))?.value).toBe('2026-11-02')
  })

  it('shows nothing at the weekend', async () => {
    await openTodayAt('2026-11-07T10:00:00')
    expect(screen.queryByRole('heading', { name: 'Your morning brief' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /wrap-up/ })).not.toBeInTheDocument()
  })

  it('shows the wrap-up after the stop-working time, with a "make it" for tomorrow', async () => {
    await openTodayAt('2026-11-02T17:45:00')
    expect(screen.getByRole('heading', { name: /end-of-day wrap-up/ })).toBeInTheDocument()
    expect(screen.getByText('Tuesday 3 November')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Make it for 7C' })).toBeInTheDocument()
    expect(screen.getByLabelText(/P1 7C/)).toBeInTheDocument()
  })
})
