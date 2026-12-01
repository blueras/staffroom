/** Design-token schema shared by app themes and resource themes (CLAUDE.md §7). */

export const COLOUR_KEYS = [
  'paper',
  'surface',
  'text',
  'muted',
  'border',
  'primary',
  'dark',
  'primaryTint',
  'accent',
  'accentLight',
  'warn',
  'warnBg',
] as const

export type ColourKey = (typeof COLOUR_KEYS)[number]
export type ThemeColours = Record<ColourKey, string>

export type Density = 'compact' | 'comfortable' | 'roomy'
export type ShadowStyle = 'none' | 'soft' | 'strong' | 'block'

export interface Theme {
  id: string
  name: string
  description?: string
  mode: 'light' | 'dark'
  colours: ThemeColours
  fonts: { heading: string; body: string; slide: string }
  /** Body text size in px (14–22). Captions and headings scale from it. */
  textSize: number
  shape: { radius: number; radiusSmall: number; borderWidth: number; shadow: ShadowStyle }
  density: Density
  graphics: { iconSet: 'line'; illustrations: 'none'; decoration: 'rings' | 'dots' | 'none' }
  headings: 'numbered-dot' | 'plain' | 'underline'
  motion: boolean
  /** Set on themes the user made; presets are built in and read-only. */
  custom?: boolean
  updatedAt?: string
}

export const COLOUR_LABELS: Record<ColourKey, string> = {
  paper: 'Page background',
  surface: 'Cards and panels',
  text: 'Text',
  muted: 'Quieter text',
  border: 'Lines and borders',
  primary: 'Main colour',
  dark: 'Main colour, deep',
  primaryTint: 'Main colour, pale',
  accent: 'Accent',
  accentLight: 'Accent, pale',
  warn: 'Warning text',
  warnBg: 'Warning background',
}
