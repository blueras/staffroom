import { backupIsOverdue } from './backupStore'

describe('backup reminder', () => {
  const now = new Date('2026-12-10T09:00:00')
  it('nags when there has never been a backup', () => {
    expect(backupIsOverdue(undefined, now)).toBe(true)
  })
  it('is quiet for 2 days, then nags', () => {
    expect(backupIsOverdue('2026-12-09T08:00:00', now)).toBe(false)
    expect(backupIsOverdue('2026-12-08T09:30:00', now)).toBe(false)
    expect(backupIsOverdue('2026-12-07T08:00:00', now)).toBe(true)
  })
})
