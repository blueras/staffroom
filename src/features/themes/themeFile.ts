import { isHexColour } from './contrast'
import { DEFAULT_THEME } from './presets'
import { COLOUR_KEYS, type Density, type ShadowStyle, type Theme } from './types'

export const THEME_FILE_EXTENSION = '.staffroom-theme'

const clamp = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback

const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback

const text = (value: unknown, fallback: string, max = 80) =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : fallback

/**
 * Checks a theme from a file (or anywhere untrusted) and returns a safe, complete theme.
 * Missing or invalid values fall back to the default theme. Throws if it isn't a theme at all.
 */
export function parseTheme(raw: unknown): Theme {
  if (!raw || typeof raw !== 'object' || !('colours' in raw)) {
    throw new Error("This file isn't a Staffroom theme.")
  }
  const r = raw as Record<string, unknown>
  const base = DEFAULT_THEME
  const coloursIn = (r.colours ?? {}) as Record<string, unknown>
  const colours = { ...base.colours }
  for (const key of COLOUR_KEYS) {
    const v = coloursIn[key]
    if (typeof v === 'string' && isHexColour(v)) colours[key] = v.toUpperCase()
  }
  const fontsIn = (r.fonts ?? {}) as Record<string, unknown>
  const shapeIn = (r.shape ?? {}) as Record<string, unknown>
  const graphicsIn = (r.graphics ?? {}) as Record<string, unknown>
  const heading = text(fontsIn.heading, base.fonts.heading, 60)

  return {
    id: crypto.randomUUID(),
    name: text(r.name, 'Imported theme'),
    description: typeof r.description === 'string' ? r.description.slice(0, 200) : undefined,
    mode: oneOf(r.mode, ['light', 'dark'] as const, 'light'),
    colours,
    fonts: {
      heading,
      body: text(fontsIn.body, base.fonts.body, 60),
      slide: text(fontsIn.slide, heading, 60),
    },
    textSize: clamp(r.textSize, 14, 22, base.textSize),
    shape: {
      radius: clamp(shapeIn.radius, 0, 40, base.shape.radius),
      radiusSmall: clamp(shapeIn.radiusSmall, 0, 40, base.shape.radiusSmall),
      borderWidth: clamp(shapeIn.borderWidth, 0, 4, base.shape.borderWidth),
      shadow: oneOf<ShadowStyle>(shapeIn.shadow, ['none', 'soft', 'strong', 'block'], 'none'),
    },
    density: oneOf<Density>(r.density, ['compact', 'comfortable', 'roomy'], 'comfortable'),
    graphics: {
      iconSet: 'line',
      illustrations: 'none',
      decoration: oneOf(graphicsIn.decoration, ['rings', 'dots', 'none'] as const, 'rings'),
    },
    headings: oneOf(r.headings, ['numbered-dot', 'plain', 'underline'] as const, 'numbered-dot'),
    motion: typeof r.motion === 'boolean' ? r.motion : true,
    custom: true,
  }
}

/** The JSON written to a .staffroom-theme file (no internal fields). */
export function serialiseTheme(theme: Theme): string {
  const { custom: _custom, updatedAt: _updatedAt, ...rest } = theme
  return JSON.stringify({ format: 'staffroom-theme', version: 1, ...rest }, null, 2)
}

export function themeFileName(theme: Theme): string {
  const slug = theme.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'theme'
  return `${slug}${THEME_FILE_EXTENSION}`
}
