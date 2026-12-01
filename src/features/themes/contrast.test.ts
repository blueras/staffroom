import { checkTheme, contrastRatio, lightness } from './contrast'
import { DEFAULT_THEME } from './presets'

describe('contrast maths', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1)
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5)
    expect(contrastRatio('#767676', '#FFFFFF')).toBeCloseTo(4.54, 1)
  })

  it('measures perceived lightness', () => {
    expect(lightness('#000000')).toBeCloseTo(0, 1)
    expect(lightness('#FFFFFF')).toBeCloseTo(100, 1)
  })

  it('flags hard-to-read text', () => {
    const theme = { ...DEFAULT_THEME, colours: { ...DEFAULT_THEME.colours, text: '#DDDDDD' } }
    const issues = checkTheme(theme)
    expect(issues.some((i) => i.id === 'text-on-paper' && i.level === 'fail')).toBe(true)
  })

  it('warns when main and accent colours are too close in lightness', () => {
    const theme = { ...DEFAULT_THEME, colours: { ...DEFAULT_THEME.colours, primary: '#2E7D32', accent: '#C62828' } }
    expect(checkTheme(theme).map((i) => i.id)).toContain('primary-accent-lightness')
  })
})
