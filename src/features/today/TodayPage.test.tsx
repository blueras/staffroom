import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'

// A fixed Wednesday in term time.
const NOW = new Date('2026-11-04T10:00:00')

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }))
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  usePlannerStore.setState({ classes: [], slots: [], events: [], lessons: [], tasks: [], bankHolidays: [] })
  await db.settings.put({ ...DEFAULT_SETTINGS, firstName: 'Sam', setupComplete: true, updatedAt: 'x' })
  await db.classes.put({ id: 'c1', code: '9X', yearGroup: '9', subject: 'Computing', colour: 'green' })
  await db.timetableSlots.bulkPut([
    { id: 's1', week: 'both', day: 3, period: 1, start: '08:50', end: '09:50', classId: 'c1', type: 'lesson', room: 'C4' },
    { id: 's2', week: 'both', day: 3, period: 3, start: '11:10', end: '12:10', type: 'duty', room: 'Canteen' },
  ])
  await db.lessons.put({
    id: 'l1',
    classId: 'c1',
    date: '2026-11-04',
    period: 1,
    title: 'Algorithms',
    specPointIds: [],
    resourceIds: [],
    status: 'ready',
  })
  await db.tasks.bulkPut([
    { id: 't1', title: 'Mark Y9 tests', due: '2026-11-03', done: false },
    { id: 't2', title: 'Book trip coach', due: '2026-11-06', done: false },
  ])
  await db.calendarEvents.put({ id: 'e1', title: 'Reports due', start: '2026-11-06', end: '2026-11-06', source: 'manual', kind: 'deadline' })
  window.location.hash = '#/today'
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Today', () => {
  it('fills everything from real data', async () => {
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Good morning, Sam' })).toBeInTheDocument()
    expect(screen.getByText('Wednesday 4 November')).toBeInTheDocument()

    const lessons = screen.getByRole('region', { name: 'Today’s lessons' })
    expect(await within(lessons).findByText('Algorithms')).toBeInTheDocument()
    expect(within(lessons).getByText('✓ Ready')).toBeInTheDocument()

    const duties = screen.getByRole('region', { name: 'Duties and meetings' })
    expect(within(duties).getByText(/Canteen/)).toBeInTheDocument()

    const todos = screen.getByRole('region', { name: 'To-dos' })
    expect(within(todos).getByRole('checkbox', { name: 'Mark Y9 tests' })).toBeInTheDocument()
    expect(within(todos).getByText(/Overdue/)).toBeInTheDocument()

    const coming = screen.getByRole('region', { name: 'Coming up' })
    expect(within(coming).getByText(/Reports due/)).toBeInTheDocument()
    expect(within(coming).getByText(/Book trip coach/)).toBeInTheDocument()

    expect(screen.getByText('Stop working at 17:30')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Outlook/ })).toHaveAttribute('href', 'https://outlook.office.com/mail/')
  })

  it('ticks off to-dos', async () => {
    render(<App />)
    const todos = await screen.findByRole('region', { name: 'To-dos' })
    const box = await within(todos).findByRole('checkbox', { name: 'Mark Y9 tests' })
    await act(async () => {
      fireEvent.click(box)
    })
    expect((await db.tasks.get('t1'))?.done).toBe(true)
  })

  it('can hide and reorder widgets, and remembers it', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Customise' }))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Hide Quick links' }))
      fireEvent.click(screen.getByRole('button', { name: 'Move To-dos up' }))
    })
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('region', { name: 'Quick links' })).not.toBeInTheDocument()
    const saved = (await db.settings.get('main'))!.todayWidgets
    expect(saved.find((w) => w.id === 'links')?.hidden).toBe(true)
    expect(saved.map((w) => w.id).indexOf('todos')).toBe(1)
  })
})
