import type { Theme } from '../features/themes/types'

/** "#5B2A5E" → "5B2A5E" (Office files want hex without the hash). */
export const hex = (c: string) => c.replace('#', '').toUpperCase()

/** Office apps use installed fonts; this is the font name to ask for. Missing fonts fall back automatically. */
export const officeFont = (name: string) => name

export function resourceFileName(title: string, ext: string): string {
  const slug = title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, ' ').slice(0, 80) || 'Staffroom'
  return `${slug}.${ext}`
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export type ExportTheme = Pick<Theme, 'colours' | 'fonts' | 'headings' | 'graphics' | 'shape'>
