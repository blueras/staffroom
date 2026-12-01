import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'
import { db } from '../data/db'

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, () => {}],
    offlineReady: [false, () => {}],
    updateServiceWorker: () => Promise.resolve(),
  }),
}))

afterEach(async () => {
  cleanup()
  await Promise.all(db.tables.map((t) => t.clear()))
  if (typeof window !== 'undefined') window.location.hash = ''
})
