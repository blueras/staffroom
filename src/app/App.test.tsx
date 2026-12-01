import { render, screen } from '@testing-library/react'
import { App } from './App'

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => {}],
    offlineReady: [false, () => {}],
    updateServiceWorker: () => Promise.resolve(),
  }),
}))

describe('App', () => {
  it('greets the user', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'Hello, Staffroom' })).toBeInTheDocument()
  })
})
