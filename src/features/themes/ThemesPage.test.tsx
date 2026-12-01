import { seedSetUpUser } from '../../test/setup'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { App } from '../../app/App'
import { DEFAULT_SETTINGS } from '../../data/settings'
import { db } from '../../data/db'
import { useSettingsStore } from '../settings/settingsStore'
import { useThemeStore } from './themeStore'

beforeEach(async () => {
  await seedSetUpUser()
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, status: 'loading' })
  useThemeStore.setState({ customThemes: [], extraFonts: [], preview: null })
  window.location.hash = '#/themes'
})

const root = () => document.documentElement.style

describe('Themes page', () => {
  it('switching preset restyles the app and is remembered', async () => {
    render(<App />)
    const card = await screen.findByRole('button', { name: /Dark focus/ })
    fireEvent.click(card)
    expect(await within(card).findByText('✓ In use')).toBeInTheDocument()
    expect(root().getPropertyValue('--colour-paper')).toBe('#121417')
    expect((await db.settings.get('main'))?.appThemeId).toBe('dark-focus')
  })

  it('previews edits live and saves them as a new theme', async () => {
    render(<App />)
    const name = await screen.findByLabelText('Theme name')
    fireEvent.change(screen.getByLabelText('Main colour colour code'), { target: { value: '#123456' } })
    expect(root().getPropertyValue('--colour-primary')).toBe('#123456')
    expect(screen.getByText('! Unsaved changes')).toBeInTheDocument()

    fireEvent.change(name, { target: { value: 'Year 7' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save as my theme' }))
    })
    expect(await screen.findByText(/Saved as “Year 7”/)).toBeInTheDocument()
    const saved = await db.themes.toArray()
    expect(saved).toHaveLength(1)
    expect(saved[0].colours.primary).toBe('#123456')
    expect((await db.settings.get('main'))?.appThemeId).toBe(saved[0].id)
  })

  it('shows a readability warning for poor contrast', async () => {
    render(<App />)
    fireEvent.change(await screen.findByLabelText('Text colour code'), { target: { value: '#EEEEEE' } })
    expect((await screen.findAllByText(/Hard to read/)).length).toBeGreaterThan(0)
  })

  it('undo throws away unsaved changes', async () => {
    render(<App />)
    fireEvent.change(await screen.findByLabelText('Main colour colour code'), { target: { value: '#123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Undo changes' }))
    expect(root().getPropertyValue('--colour-primary')).toBe('#5B2A5E')
  })
})
