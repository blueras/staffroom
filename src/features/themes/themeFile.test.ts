import { parseTheme, serialiseTheme, themeFileName } from './themeFile'
import { PRESETS } from './presets'

describe('theme files', () => {
  it('round-trips a theme through a file', () => {
    const original = PRESETS[3]
    const back = parseTheme(JSON.parse(serialiseTheme(original)))
    expect(back.colours).toEqual(original.colours)
    expect(back.fonts).toEqual(original.fonts)
    expect(back.custom).toBe(true)
    expect(back.id).not.toBe(original.id)
  })

  it('rejects files that are not themes', () => {
    expect(() => parseTheme({ hello: 'world' })).toThrow(/isn't a Staffroom theme/)
    expect(() => parseTheme(null)).toThrow()
  })

  it('ignores bad values and keeps safe defaults', () => {
    const t = parseTheme({
      colours: { primary: 'red', accent: '#123456', paper: 'url(javascript:alert(1))' },
      textSize: 500,
      shape: { radius: -4, shadow: 'evil' },
      mode: 'neon',
    })
    expect(t.colours.accent).toBe('#123456')
    expect(t.colours.primary).toMatch(/^#[0-9A-F]{6}$/)
    expect(t.colours.paper).toMatch(/^#[0-9A-F]{6}$/)
    expect(t.textSize).toBe(22)
    expect(t.shape.radius).toBe(0)
    expect(t.shape.shadow).toBe('none')
    expect(t.mode).toBe('light')
  })

  it('makes a tidy file name', () => {
    expect(themeFileName({ ...PRESETS[0], name: 'My Year 7 Theme!' })).toBe('my-year-7-theme.staffroom-theme')
  })
})
