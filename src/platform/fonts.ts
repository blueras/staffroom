/**
 * Loading fonts that aren't bundled: Google Fonts by name (needs internet the first time;
 * the service worker then caches them) and font files the user uploads.
 */

const VALID_NAME = /^[A-Za-z0-9][A-Za-z0-9 ]{0,59}$/

export function isValidFontName(name: string): boolean {
  return VALID_NAME.test(name.trim())
}

/** Tidies what the user typed: "roboto  slab" → "Roboto Slab". */
export function normaliseFontName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w.length > 0 && w === w.toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ')
}

export function googleFontCssUrls(name: string): string[] {
  const family = encodeURIComponent(name.trim()).replace(/%20/g, '+')
  // Not every font has a bold weight, and Google rejects the request if a weight is missing.
  return [
    `https://fonts.googleapis.com/css2?family=${family}:wght@400;700&display=swap`,
    `https://fonts.googleapis.com/css2?family=${family}&display=swap`,
  ]
}

const loaded = new Set<string>()

/** Loads a Google Font. Resolves true if it was found, false if Google doesn't have it or we're offline. */
export async function loadGoogleFont(name: string): Promise<boolean> {
  if (!isValidFontName(name)) return false
  if (loaded.has(name)) return true
  for (const url of googleFontCssUrls(name)) {
    try {
      const res = await fetch(url)
      if (!res.ok) continue
      const css = await res.text()
      // Only accept a real @font-face sheet that points at Google's font server.
      if (!css.includes('@font-face') || /url\((?!https:\/\/fonts\.gstatic\.com\/)/.test(css)) continue
      const style = document.createElement('style')
      style.dataset.googleFont = name
      style.textContent = css
      document.head.appendChild(style)
      loaded.add(name)
      return true
    } catch {
      return false
    }
  }
  return false
}

export function unloadGoogleFont(name: string): void {
  document.head.querySelectorAll('style[data-google-font]').forEach((el) => {
    if ((el as HTMLElement).dataset.googleFont === name) el.remove()
  })
  loaded.delete(name)
}

export const FONT_FILE_TYPES = '.woff2,.woff,.ttf,.otf'

/** "My-Font_Bold.ttf" → "My Font Bold" */
export function familyFromFileName(fileName: string): string {
  const base = fileName.replace(/\.(woff2?|ttf|otf)$/i, '').replace(/[-_]+/g, ' ').replace(/[^A-Za-z0-9 ]/g, '')
  return base.trim().slice(0, 60) || 'My font'
}

/** Registers an uploaded font file with the browser. */
export async function registerFontFile(family: string, blob: Blob): Promise<boolean> {
  if (typeof FontFace === 'undefined' || !document.fonts) return false
  try {
    const face = new FontFace(family, await blob.arrayBuffer())
    await face.load()
    document.fonts.add(face)
    return true
  } catch {
    return false
  }
}
