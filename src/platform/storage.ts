export type PersistState = 'persisted' | 'not-persisted' | 'unsupported'

/**
 * Asks the browser to keep our data even when the device is low on space.
 * The browser may say no (often until the app is installed or used regularly); we just report it.
 */
export async function requestPersistentStorage(): Promise<PersistState> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined
  if (!storage?.persist || !storage.persisted) return 'unsupported'
  try {
    if (await storage.persisted()) return 'persisted'
    return (await storage.persist()) ? 'persisted' : 'not-persisted'
  } catch {
    return 'not-persisted'
  }
}
