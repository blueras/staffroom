/**
 * Fonts bundled with the app (self-hosted from Fontsource, all SIL Open Font Licence),
 * so they work offline and when Google Fonts is blocked. Imported in bundledFonts.ts.
 */
export type FontCategory = 'sans' | 'rounded' | 'serif' | 'display' | 'handwriting' | 'mono'

export interface FontInfo {
  /** The name people see and that themes store, e.g. "Lexend". */
  name: string
  /** The CSS family registered by the font files. */
  family: string
  category: FontCategory
  /** Designed or widely recommended for readability (dyslexia, low vision, early readers). */
  readable?: boolean
  source: 'bundled' | 'google' | 'uploaded'
}

const v = (name: string, category: FontCategory, readable = false): FontInfo => ({
  name,
  family: `${name} Variable`,
  category,
  readable,
  source: 'bundled',
})
const s = (name: string, category: FontCategory, readable = false): FontInfo => ({
  name,
  family: name,
  category,
  readable,
  source: 'bundled',
})

export const BUNDLED_FONTS: FontInfo[] = [
  v('Lexend', 'sans', true),
  s('Atkinson Hyperlegible', 'sans', true),
  s('OpenDyslexic', 'sans', true),
  s('Andika', 'sans', true),
  v('Inter', 'sans'),
  v('DM Sans', 'sans'),
  v('Roboto', 'sans'),
  v('Open Sans', 'sans'),
  s('Lato', 'sans'),
  v('Work Sans', 'sans'),
  v('Outfit', 'sans'),
  v('Montserrat', 'sans'),
  v('Raleway', 'sans'),
  v('Space Grotesk', 'display'),
  s('Poppins', 'display'),
  v('Nunito', 'rounded'),
  v('Quicksand', 'rounded'),
  v('Fredoka', 'rounded'),
  s('Comic Neue', 'handwriting'),
  v('Source Serif 4', 'serif'),
  v('Merriweather', 'serif'),
  v('Lora', 'serif'),
  v('Bitter', 'serif'),
  v('Fraunces', 'serif'),
  v('Playfair Display', 'serif'),
  v('JetBrains Mono', 'mono'),
]

export const CATEGORY_LABELS: Record<FontCategory, string> = {
  sans: 'Clean',
  rounded: 'Rounded and friendly',
  display: 'Bold and modern',
  handwriting: 'Handwritten',
  serif: 'Classic (serif)',
  mono: 'Code',
}

const FALLBACKS: Record<FontCategory, string> = {
  sans: "system-ui, 'Segoe UI', Roboto, Arial, sans-serif",
  rounded: "system-ui, 'Segoe UI', Arial, sans-serif",
  display: "system-ui, 'Segoe UI', Arial, sans-serif",
  handwriting: "'Comic Sans MS', system-ui, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "Consolas, 'Courier New', monospace",
}

/** Builds a CSS font-family list for a font name, with sensible fallbacks. */
export function fontStack(name: string, extra: FontInfo[] = []): string {
  const info = [...BUNDLED_FONTS, ...extra].find((f) => f.name === name)
  const quote = (f: string) => `'${f.replace(/'/g, '')}'`
  if (!info) return `${quote(name)}, ${FALLBACKS.sans}`
  const families = info.family === info.name ? [info.name] : [info.family, info.name]
  return `${families.map(quote).join(', ')}, ${FALLBACKS[info.category]}`
}
