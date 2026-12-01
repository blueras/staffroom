import { fontStack, type FontInfo } from './fonts'
import type { ColourKey, Density, ShadowStyle, Theme } from './types'

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)

const SPACING: Record<Density, number> = { compact: 0.75, comfortable: 1, roomy: 1.25 }
const BASE_SPACE = [4, 8, 16, 24, 40]

const SHADOWS: Record<ShadowStyle, string> = {
  none: 'none',
  soft: '0 1px 2px rgb(0 0 0 / 0.06), 0 4px 14px rgb(0 0 0 / 0.08)',
  strong: '0 2px 4px rgb(0 0 0 / 0.14), 0 10px 28px rgb(0 0 0 / 0.18)',
  block: '4px 4px 0 var(--colour-text)',
}

/** Turns a theme into CSS custom properties. Pure, so it can be tested. */
export function themeToCssVars(theme: Theme, extraFonts: FontInfo[] = []): Record<string, string> {
  const vars: Record<string, string> = {}
  for (const [key, value] of Object.entries(theme.colours)) {
    vars[`--colour-${kebab(key as ColourKey)}`] = value
  }
  vars['--font-heading'] = fontStack(theme.fonts.heading, extraFonts)
  vars['--font-body'] = fontStack(theme.fonts.body, extraFonts)
  vars['--font-slide'] = fontStack(theme.fonts.slide, extraFonts)

  const size = Math.min(22, Math.max(14, theme.textSize))
  vars['--font-size-body'] = `${size}px`
  vars['--font-size-caption'] = `${Math.max(12, Math.round(size * 0.8125))}px`
  vars['--font-size-h1'] = `${Math.round(size * 2.25)}px`

  vars['--radius'] = `${theme.shape.radius}px`
  vars['--radius-small'] = `${theme.shape.radiusSmall}px`
  vars['--border-width'] = `${theme.shape.borderWidth}px`
  vars['--shadow'] = SHADOWS[theme.shape.shadow] ?? 'none'

  const scale = SPACING[theme.density] ?? 1
  BASE_SPACE.forEach((px, i) => {
    vars[`--space-${i + 1}`] = `${Math.round(px * scale)}px`
  })
  return vars
}

export const THEME_CACHE_KEY = 'staffroom.appliedTheme'

interface CachedTheme {
  vars: Record<string, string>
  attrs: Record<string, string>
}

function attrsFor(theme: Theme): Record<string, string> {
  return {
    'data-mode': theme.mode,
    'data-motion': theme.motion ? 'on' : 'off',
    'data-headings': theme.headings,
    'data-decoration': theme.graphics.decoration,
  }
}

function write({ vars, attrs }: CachedTheme) {
  const root = document.documentElement
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v)
  for (const [k, v] of Object.entries(attrs)) root.setAttribute(k, v)
  root.style.colorScheme = attrs['data-mode'] === 'dark' ? 'dark' : 'light'
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta && vars['--colour-primary']) meta.setAttribute('content', vars['--colour-primary'])
}

/** Applies a theme to the whole app and remembers it so the next start has no flash of the old look. */
export function applyTheme(theme: Theme, extraFonts: FontInfo[] = []): void {
  const cached: CachedTheme = { vars: themeToCssVars(theme, extraFonts), attrs: attrsFor(theme) }
  write(cached)
  try {
    localStorage.setItem(THEME_CACHE_KEY, JSON.stringify(cached))
  } catch {
    // Storage can be blocked; the theme still applies once settings load.
  }
}

/** Called before the app first renders. */
export function applyCachedTheme(): void {
  try {
    const raw = localStorage.getItem(THEME_CACHE_KEY)
    if (raw) write(JSON.parse(raw) as CachedTheme)
  } catch {
    // Ignore: the default tokens in tokens.css are used until settings load.
  }
}
