import { useState } from 'react'
import type { Sheet, Slide } from '../data/content'
import { useThemeStore } from '../features/themes/themeStore'
import type { Theme } from '../features/themes/types'
import ui from '../ui/controls.module.css'
import { downloadBlob, resourceFileName } from './common'

interface Props {
  title: string
  theme: Theme
  slides?: Slide[]
  sheet?: Sheet
}

/** "PowerPoint", "Word" and "PDF" buttons for anything Staffroom makes. */
export function ExportButtons({ title, theme, slides, sheet }: Props) {
  const extraFonts = useThemeStore((s) => s.extraFonts)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch {
      setError('! That export didn’t work. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={ui.form}>
      <div className={ui.row}>
        {slides && slides.length > 0 && (
          <button
            type="button"
            className={ui.secondary}
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const { buildPptx } = await import('./pptx')
                downloadBlob(await buildPptx(title, slides, theme), resourceFileName(title, 'pptx'))
              })
            }
          >
            Download PowerPoint
          </button>
        )}
        {sheet && (
          <>
            <button
              type="button"
              className={ui.secondary}
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const { buildDocx } = await import('./docx')
                  downloadBlob(await buildDocx(sheet, theme), resourceFileName(title, 'docx'))
                })
              }
            >
              Download Word
            </button>
            <button
              type="button"
              className={ui.secondary}
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const { printSheet } = await import('./print')
                  printSheet(sheet, theme, extraFonts)
                })
              }
            >
              Print or save as PDF
            </button>
          </>
        )}
      </div>
      <p className={ui.hint}>
        Exports use the “{theme.name}” theme. If a computer doesn’t have the theme’s font installed, Office uses a similar
        one.
      </p>
      {error && <p className={ui.issue}>{error}</p>}
    </div>
  )
}
