import type { Theme } from './types'

const HEX = /^#([0-9a-f]{6})$/i

export function isHexColour(value: string): boolean {
  return HEX.test(value)
}

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function linear(c: number): number {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** WCAG relative luminance (0–1). */
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map(linear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** CIE L* perceived lightness (0–100). Colour-blind people rely mostly on lightness differences. */
export function lightness(hex: string): number {
  const y = luminance(hex)
  return y <= 216 / 24389 ? y * (24389 / 27) : 116 * Math.cbrt(y) - 16
}

export interface ContrastIssue {
  id: string
  level: 'fail' | 'warn'
  message: string
  ratio?: number
}

/** Pairs of colours that appear together as text on a background in the app. */
const TEXT_PAIRS: { fg: keyof Theme['colours']; bg: keyof Theme['colours']; what: string }[] = [
  { fg: 'text', bg: 'paper', what: 'Text on the page background' },
  { fg: 'text', bg: 'surface', what: 'Text on cards' },
  { fg: 'muted', bg: 'surface', what: 'Quieter text on cards' },
  { fg: 'muted', bg: 'paper', what: 'Quieter text on the page background' },
  { fg: 'primary', bg: 'surface', what: 'Headings and links on cards' },
  { fg: 'primary', bg: 'paper', what: 'Headings on the page background' },
  { fg: 'surface', bg: 'primary', what: 'Button labels' },
  { fg: 'accent', bg: 'surface', what: 'Accent text on cards' },
  { fg: 'dark', bg: 'primaryTint', what: 'Selected menu item' },
  { fg: 'warn', bg: 'warnBg', what: 'Warning messages' },
]

export const AA_TEXT = 4.5
/** Below this lightness gap, two colours can look the same to colour-blind people. */
export const MIN_LIGHTNESS_GAP = 15

export function checkTheme(theme: Theme): ContrastIssue[] {
  const c = theme.colours
  const issues: ContrastIssue[] = []
  for (const { fg, bg, what } of TEXT_PAIRS) {
    if (!isHexColour(c[fg]) || !isHexColour(c[bg])) continue
    const ratio = contrastRatio(c[fg], c[bg])
    if (ratio < AA_TEXT) {
      issues.push({
        id: `${fg}-on-${bg}`,
        level: 'fail',
        ratio,
        message: `Hard to read: ${what.charAt(0).toLowerCase()}${what.slice(1)} (contrast ${ratio.toFixed(1)}:1, needs at least 4.5:1).`,
      })
    }
  }
  if (isHexColour(c.primary) && isHexColour(c.accent)) {
    const gap = Math.abs(lightness(c.primary) - lightness(c.accent))
    if (gap < MIN_LIGHTNESS_GAP) {
      issues.push({
        id: 'primary-accent-lightness',
        level: 'warn',
        message:
          'The main and accent colours are similar in lightness, so some colour-blind people may not tell them apart. Make one lighter or darker.',
      })
    }
  }
  return issues
}

/** Shown in a colour picker if a stored colour is somehow invalid. */
export const PICKER_FALLBACK = '#000000'
