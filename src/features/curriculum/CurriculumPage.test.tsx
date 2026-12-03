import { act, fireEvent, render, screen } from '@testing-library/react'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { seedSetUpUser } from '../../test/setup'
import { useAssessStore } from '../assess/assessStore'
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'
import { useSpecStore } from '../specs/specStore'

beforeEach(async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 404 }))
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  usePlannerStore.setState({ ready: false, classes: [], slots: [], events: [], lessons: [], tasks: [], bankHolidays: [] })
  useSpecStore.setState({ specs: [], loaded: false })
  useAssessStore.setState({ loaded: false, assessments: [], results: [], schemes: [] })
  await seedSetUpUser()
  await db.classes.put({ id: 'c1', code: '10D', yearGroup: '10', subject: 'CS', colour: 'blue', specId: 's1' })
  await db.specs.put({
    id: 's1', board: 'Board', qualification: 'GCSE', code: 'X1', source: 'user',
    points: [{ id: '1', ref: '1', title: 'Area' }, { id: '1.1', ref: '1.1', title: 'First idea', parentRef: '1' }, { id: '1.2', ref: '1.2', title: 'Second idea', parentRef: '1' }],
  })
  await db.lessons.put({ id: 'l1', classId: 'c1', date: '2026-01-05', period: 1, title: 'Intro', specPointIds: ['s1:1.1'], resourceIds: [], status: 'taught' })
})
afterEach(() => vi.restoreAllMocks())

describe('curriculum', () => {
  it('shows coverage for a class, and the selected point’s lessons and make buttons', async () => {
    window.location.hash = '#/curriculum?classId=c1'
    render(<App />)
    expect(await screen.findByText(/points taught to 10D/)).toBeInTheDocument()
    expect(screen.getByText(/1 of 2/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: /1\.1 First idea/ }))
    expect(screen.getByRole('heading', { name: /1 point: 1\.1/ })).toBeInTheDocument()
    expect(screen.getByText(/Intro/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quiz or test' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Not covered yet' }))
    expect(screen.queryByRole('checkbox', { name: /1\.1 First idea/ })).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /1\.2 Second idea/ })).toBeInTheDocument()
  })

  it('builds a scheme of work and suggests what’s next', async () => {
    window.location.hash = '#/curriculum?tab=scheme'
    render(<App />)
    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: /Start with six half terms/ }))
    })
    // Two points over six half terms: 1.1 in Autumn 1 (already taught), 1.2 in Autumn 2.
    expect(await screen.findByText((_, el) => el?.tagName === 'P' && el.textContent === 'Next up for 10D: 1.2 Second idea (Autumn 2)')).toBeInTheDocument()
    expect((await db.schemes.toArray())[0].blocks.slice(0, 2).map((b) => b.refs)).toEqual([['1.1'], ['1.2']])
  })
})
