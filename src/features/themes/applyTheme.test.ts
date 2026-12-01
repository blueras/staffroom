import { applyTheme, applyCachedTheme, themeToCssVars } from './applyTheme'
import { PRESETS } from './presets'

const calm = PRESETS.find((p) => p.id === 'plum-olive')!
const dark = PRESETS.find((p) => p.id === 'dark-focus')!

describe('themeToCssVars', () => {
  it('turns every colour token into a CSS variable', () => {
    const vars = themeToCssVars(calm)
    expect(vars['--colour-primary']).toBe(calm.colours.primary)
    expect(vars['--colour-primary-tint']).toBe(calm.colours.primaryTint)
    expect(vars['--colour-warn-bg']).toBe(calm.colours.warnBg)
  })

  it('sets fonts with offline fallbacks', () => {
    expect(themeToCssVars(calm)['--font-body']).toMatch(/^'Lexend Variable', 'Lexend', .*sans-serif$/)
  })

  it('scales text but never makes captions smaller than 12px', () => {
    const vars = themeToCssVars({ ...calm, textSize: 14 })
    expect(vars['--font-size-body']).toBe('14px')
    expect(parseInt(vars['--font-size-caption'])).toBeGreaterThanOrEqual(12)
  })

  it('changes spacing with density', () => {
    expect(themeToCssVars({ ...calm, density: 'roomy' })['--space-3']).toBe('20px')
    expect(themeToCssVars({ ...calm, density: 'compact' })['--space-3']).toBe('12px')
  })
})

describe('applyTheme', () => {
  it('restyles the page and remembers the theme for next time', () => {
    applyTheme(dark)
    const root = document.documentElement
    expect(root.style.getPropertyValue('--colour-paper')).toBe(dark.colours.paper)
    expect(root.dataset.mode).toBe('dark')

    root.removeAttribute('style')
    applyCachedTheme()
    expect(root.style.getPropertyValue('--colour-paper')).toBe(dark.colours.paper)
  })
})
