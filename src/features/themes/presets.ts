import type { Theme } from './types'

/**
 * Built-in presets. The JSON files live in public/data/presets/ (so they can also be downloaded
 * as theme kits) and are bundled here at build time so they work offline with no loading delay.
 */
const files = import.meta.glob<Theme & { order: number }>('../../../public/data/presets/*.json', {
  eager: true,
  import: 'default',
})

export const PRESETS: Theme[] = Object.values(files)
  .sort((a, b) => a.order - b.order)
  .map(({ order: _order, ...theme }) => theme)

export const DEFAULT_THEME_ID = 'plum-olive'

export const DEFAULT_THEME: Theme = PRESETS.find((t) => t.id === DEFAULT_THEME_ID) ?? PRESETS[0]
