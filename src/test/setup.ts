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

/** Test helper: an existing user who has finished setup (so the app opens on the page asked for). */
export async function seedSetUpUser(extra: Record<string, unknown> = {}) {
  const { DEFAULT_SETTINGS } = await import('../data/settings')
  await db.settings.put({ ...DEFAULT_SETTINGS, setupComplete: true, updatedAt: '2026-01-01T00:00:00Z', ...extra })
}
