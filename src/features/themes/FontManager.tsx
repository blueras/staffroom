import { useState, type FormEvent } from 'react'
import { FONT_FILE_TYPES } from '../../platform/fonts'
import { fontStack } from './fonts'
import { useThemeStore } from './themeStore'
import styles from './Themes.module.css'

export function FontManager() {
  const extraFonts = useThemeStore((s) => s.extraFonts)
  const addGoogleFont = useThemeStore((s) => s.addGoogleFont)
  const addFontFile = useThemeStore((s) => s.addFontFile)
  const removeFont = useThemeStore((s) => s.removeFont)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  async function onAdd(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    const result = await addGoogleFont(name)
    setBusy(false)
    if (result.ok) {
      setName('')
      setMessage({ ok: true, text: `✓ ${result.name} added. Choose it in “Make it yours”.` })
    } else {
      setMessage({ ok: false, text: `! ${result.message}` })
    }
  }

  async function onFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    const result = await addFontFile(file)
    setBusy(false)
    setMessage(
      result.ok
        ? { ok: true, text: `✓ ${result.name} added. Choose it in “Make it yours”.` }
        : { ok: false, text: `! ${result.message}` },
    )
  }

  return (
    <div className={styles.fontManager}>
      <p className={styles.hint}>
        Staffroom comes with 26 fonts that work offline. You can add more here.
      </p>

      <form className={styles.inline} onSubmit={onAdd}>
        <label className={styles.field}>
          <span>Add a Google font by name</span>
          <span className={styles.hintSmall}>
            Browse at{' '}
            <a href="https://fonts.google.com" target="_blank" rel="noreferrer">
              fonts.google.com
            </a>
            . Needs internet the first time; after that it works offline on this device.
          </span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Roboto Slab" />
        </label>
        <button type="submit" className={styles.primary} disabled={busy || !name.trim()}>
          Add font
        </button>
      </form>

      <label className={styles.field}>
        <span>Or upload a font file</span>
        <span className={styles.hintSmall}>
          .woff2, .woff, .ttf or .otf. Only upload fonts you’re allowed to use. The file stays on this device.
        </span>
        <input
          type="file"
          accept={FONT_FILE_TYPES}
          disabled={busy}
          onChange={(e) => {
            void onFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </label>

      <p role="status" className={message?.ok === false ? styles.issue : styles.ok}>
        {busy ? 'Adding…' : message?.text}
      </p>

      {extraFonts.length > 0 && (
        <>
          <h3 className={styles.subheading}>Your fonts</h3>
          <ul className={styles.fontList}>
            {extraFonts.map((f) => (
              <li key={`${f.source}-${f.name}`}>
                <span style={{ fontFamily: fontStack(f.name, extraFonts) }}>{f.name}</span>
                <span className={styles.hintSmall}>{f.source === 'google' ? 'Google font' : 'Uploaded'}</span>
                <button type="button" className={styles.secondary} onClick={() => void removeFont(f.name)}>
                  Remove <span className={styles.visuallyHidden}>{f.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
