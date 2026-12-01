import { familyFromFileName, googleFontCssUrls, isValidFontName, normaliseFontName } from './fonts'

describe('font helpers', () => {
  it('tidies typed font names', () => {
    expect(normaliseFontName('  roboto   slab ')).toBe('Roboto Slab')
    expect(normaliseFontName('IBM Plex Sans')).toBe('IBM Plex Sans')
  })

  it('only accepts safe font names', () => {
    expect(isValidFontName('Roboto Slab')).toBe(true)
    expect(isValidFontName('Bad"; } body { x')).toBe(false)
    expect(isValidFontName('')).toBe(false)
  })

  it('builds Google Fonts URLs with a fallback without weights', () => {
    const [withWeights, plain] = googleFontCssUrls('Roboto Slab')
    expect(withWeights).toBe('https://fonts.googleapis.com/css2?family=Roboto+Slab:wght@400;700&display=swap')
    expect(plain).toBe('https://fonts.googleapis.com/css2?family=Roboto+Slab&display=swap')
  })

  it('names uploaded fonts from the file name', () => {
    expect(familyFromFileName('My-Font_Bold.ttf')).toBe('My Font Bold')
    expect(familyFromFileName('...woff2')).toBe('My font')
  })
})
