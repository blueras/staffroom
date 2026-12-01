import { render, screen } from '@testing-library/react'
import { UpdatePrompt } from './UpdatePrompt'

const update = vi.fn(() => Promise.resolve())
let needRefresh = true

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [needRefresh, (v: boolean) => (needRefresh = v)],
    offlineReady: [false, () => {}],
    updateServiceWorker: update,
  }),
}))


describe('UpdatePrompt', () => {
  it('offers a reload when a new version is ready', () => {
    needRefresh = true
    render(<UpdatePrompt />)
    expect(screen.getByText('New version ready.')).toBeInTheDocument()
    screen.getByRole('button', { name: 'Reload' }).click()
    expect(update).toHaveBeenCalledWith(true)
  })

  it('shows nothing when up to date', () => {
    needRefresh = false
    const { container } = render(<UpdatePrompt />)
    expect(container).toBeEmptyDOMElement()
  })
})
