import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import type { Sheet } from '../data/content'
import { SheetView, Themed } from '../ui/ContentViews'
import type { FontInfo } from '../features/themes/fonts'
import type { Theme } from '../features/themes/types'

/**
 * PDF export: shows the browser's print window with just the sheet, where the user picks
 * "Save as PDF". It prints from this page, so the theme's self-hosted fonts are already loaded.
 */
export function printSheet(sheet: Sheet, theme: Theme, extraFonts: FontInfo[] = []): void {
  const host = document.createElement('div')
  host.id = 'print-root'
  document.body.appendChild(host)
  const root = createRoot(host)
  flushSync(() =>
    root.render(
      <Themed theme={theme} extraFonts={extraFonts}>
        <SheetView sheet={sheet} />
      </Themed>,
    ),
  )
  document.body.classList.add('printing')
  const done = () => {
    document.body.classList.remove('printing')
    root.unmount()
    host.remove()
    window.removeEventListener('afterprint', done)
  }
  window.addEventListener('afterprint', done)
  const old = document.title
  document.title = sheet.title
  window.print()
  document.title = old
  // Some browsers don't fire afterprint reliably.
  setTimeout(done, 60_000)
}
