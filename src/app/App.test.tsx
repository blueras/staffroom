import { seedSetUpUser } from '../test/setup'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { App } from './App'
import { useSettingsStore } from '../features/settings/settingsStore'
import { DEFAULT_SETTINGS } from '../data/settings'

beforeEach(() => {
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
})

describe('App', () => {
  it('greets an existing user on Today', async () => {
    await seedSetUpUser()
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: /^Good (morning|afternoon|evening)$/ })).toBeInTheDocument()
  })

  it('keeps settings after the app is closed and reopened', async () => {
    await seedSetUpUser()
    window.location.hash = '#/settings'
    const first = render(<App />)
    fireEvent.change(await screen.findByLabelText('First name'), { target: { value: 'Sam' } })
    fireEvent.change(screen.getByLabelText(/Lesson length/), { target: { value: '50' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(await screen.findByText('✓ Saved')).toBeInTheDocument()
    first.unmount()

    // "Close" the app: forget everything held in memory, then start again from storage.
    useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
    await act(async () => {
      window.location.hash = '#/today'
    })
    render(<App />)
    expect(await screen.findByRole('heading', { level: 1, name: /, Sam$/ })).toBeInTheDocument()

    await act(async () => {
      window.location.hash = '#/settings'
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    })
    expect(await screen.findByLabelText(/Lesson length/)).toHaveValue(50)
  })
})
