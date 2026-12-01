import { seedSetUpUser } from '../../test/setup'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { useSettingsStore } from '../settings/settingsStore'
import { mondayOf, today } from './dates'
import { usePlannerStore } from './plannerStore'

beforeEach(async () => {
  await seedSetUpUser()
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  usePlannerStore.setState({ classes: [], slots: [], events: [], lessons: [], tasks: [], bankHolidays: [] })
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 404 }))
})
afterEach(() => vi.restoreAllMocks())

describe('timetable to planner', () => {
  it('a class added to the timetable shows in the planner, and can be planned', async () => {
    window.location.hash = '#/timetable'
    const view = render(<App />)
    fireEvent.change(await screen.findByLabelText('Class code'), { target: { value: '10d' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add class' }))
    expect(await screen.findByText('10D', { selector: 'strong' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Monday P1'), { target: { value: `class:${(await db.classes.toArray())[0].id}` } })
    await screen.findByPlaceholderText('Room')
    view.unmount()

    // Plan it in the week view (going to next week if today is a weekend or holiday doesn't matter: Monday is shown).
    window.location.hash = '#/planner'
    render(<App />)
    const monday = await screen.findByRole('listitem', { name: new RegExp(new Date(mondayOf(today())).toLocaleDateString('en-GB', { weekday: 'short' })) })
    fireEvent.click(within(monday).getByRole('button', { name: /10D/ }))
    fireEvent.change(await screen.findByLabelText('What’s the lesson?'), { target: { value: 'Binary addition' } })
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'ready' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save lesson' }))
    expect(await within(monday).findByText('Binary addition')).toBeInTheDocument()
    expect(within(monday).getByText('✓ Ready')).toBeInTheDocument()
    expect((await db.lessons.toArray())[0]).toMatchObject({ title: 'Binary addition', status: 'ready', period: 1 })
  })
})
