import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { App } from '../../app/App'
import { db } from '../../data/db'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { seedSetUpUser } from '../../test/setup'
import { sanitiseForAI } from '../../ai/sanitise'
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'
import { useSpecStore } from '../specs/specStore'
import { useAssessStore } from './assessStore'

beforeEach(async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]', { status: 404 }))
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  usePlannerStore.setState({ ready: false, classes: [], slots: [], events: [], lessons: [], tasks: [], bankHolidays: [] })
  useSpecStore.setState({ specs: [], loaded: false })
  useAssessStore.setState({ loaded: false, assessments: [], results: [], schemes: [] })
  await seedSetUpUser()
  await db.classes.put({ id: 'c1', code: '11CS', yearGroup: '11', subject: 'CS', colour: 'blue', specId: 's1' })
  await db.specs.put({
    id: 's1', board: 'Board', qualification: 'GCSE', code: 'X1', source: 'user',
    points: [{ id: '1.1', ref: '1.1', title: 'First idea' }, { id: '1.2', ref: '1.2', title: 'Second idea' }],
  })
})
afterEach(() => vi.restoreAllMocks())

describe('assessments', () => {
  it('maps a test, pastes marks (keeping only averages), analyses and reports', async () => {
    window.location.hash = '#/assess?edit=new'
    render(<App />)
    fireEvent.change(await screen.findByLabelText('Test name'), { target: { value: 'Mock 1' } })
    fireEvent.change(screen.getByLabelText('Marks for question 1'), { target: { value: '4' } })
    fireEvent.change(screen.getByLabelText('Spec points for question 1'), { target: { value: '1.1' } })
    fireEvent.click(screen.getByRole('button', { name: '+ Add a question' }))
    fireEvent.change(screen.getByLabelText('Marks for question 2'), { target: { value: '6' } })
    fireEvent.change(screen.getByLabelText('Spec points for question 2'), { target: { value: '1.2' } })
    fireEvent.change(screen.getByLabelText('Skill for question 2'), { target: { value: 'extended' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save and add results' }))
    })

    // Paste marks with a names column.
    fireEvent.click(await screen.findByRole('button', { name: 'Paste marks from a spreadsheet' }))
    fireEvent.change(screen.getByLabelText(/Paste the marks/), { target: { value: 'Name\tQ1\tQ2\nPupil Alpha\t4\t1\nPupil Beta\t3\t2\nPupil Gamma\t4\t0' } })
    fireEvent.click(screen.getByRole('button', { name: 'Work out the averages' }))
    expect(await screen.findByText(/Read 3 rows, ignored 1 column/)).toBeInTheDocument()
    expect((screen.getByLabelText(/Paste the marks/) as HTMLTextAreaElement).value).toBe('')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save and see the analysis' }))
    })

    // Nothing individual was saved.
    const [saved] = await db.classResults.toArray()
    expect(JSON.stringify(saved)).not.toMatch(/Pupil|Alpha/)
    expect(Object.values(saved.averages).map((v) => Math.round(v * 100) / 100)).toEqual([3.67, 1])
    expect(saved.sat).toBe(3)

    expect(await screen.findByRole('heading', { name: '11CS: Mock 1' })).toBeInTheDocument()
    expect(screen.getByText('47%')).toBeInTheDocument()
    const gaps = screen.getByRole('heading', { name: 'Biggest gaps' }).parentElement!
    expect(within(gaps).getByText('1.2')).toBeInTheDocument()
    expect(screen.getAllByText(/Model answer|model answer/).length).toBeGreaterThan(0) // extended-writing strategies

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Add to a meeting report' }))
    })
    expect(await screen.findByRole('heading', { name: 'Meeting report' })).toBeInTheDocument()
    expect((await screen.findAllByText(/11CS: Mock 1/)).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Download PowerPoint' })).toBeInTheDocument()
  })

  it('sends AI only spec wording and class percentages', () => {
    const r = sanitiseForAI(
      'assessment-strategies',
      { qualification: 'GCSE X1', assessment: '11CS Mock 1', specPoints: ['1.1 First idea: 92%'], skills: ['Recall: 80%'], overall: 47, classCode: '11CS', marks: [[4, 1]] },
      { classCodes: ['11CS'], personalWords: [] },
    )
    expect(r.input).toEqual({ qualification: 'GCSE X1', assessment: 'Mock 1', specPoints: ['1.1 First idea: 92%'], skills: ['Recall: 80%'], overall: 47 })
  })
})
