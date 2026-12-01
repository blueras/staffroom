import { checkTheme } from './contrast'
import { BUNDLED_FONTS } from './fonts'
import { PRESETS } from './presets'

describe('built-in presets', () => {
  it('includes the six presets from the brief', () => {
    const ids = PRESETS.map((p) => p.id)
    for (const id of ['plum-olive', 'clean-sleek', 'warm-friendly', 'bold-playful', 'classic-academic', 'dark-focus']) {
      expect(ids).toContain(id)
    }
  })

  it.each(PRESETS.map((p) => [p.name, p]))('%s passes the contrast and colour-blind checks', (_name, preset) => {
    expect(checkTheme(preset)).toEqual([])
  })

  it.each(PRESETS.map((p) => [p.name, p]))('%s only uses bundled fonts', (_name, preset) => {
    const names = BUNDLED_FONTS.map((f) => f.name)
    expect(names).toContain(preset.fonts.heading)
    expect(names).toContain(preset.fonts.body)
    expect(names).toContain(preset.fonts.slide)
  })
})
