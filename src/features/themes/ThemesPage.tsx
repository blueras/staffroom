import { useEffect, useState } from 'react'
import { PageHeading } from '../../ui/Heading'
import { useSettingsStore } from '../settings/settingsStore'
import { FontManager } from './FontManager'
import { ThemeEditor } from './ThemeEditor'
import { ThemeGallery } from './ThemeGallery'
import { parseTheme, THEME_FILE_EXTENSION } from './themeFile'
import { allThemes, findTheme, useThemeStore } from './themeStore'
import type { Theme } from './types'
import styles from './Themes.module.css'

export function ThemesPage() {
  const settings = useSettingsStore((s) => s.settings)
  const updateSettings = useSettingsStore((s) => s.update)
  const customThemes = useThemeStore((s) => s.customThemes)
  const extraFonts = useThemeStore((s) => s.extraFonts)
  const preview = useThemeStore((s) => s.preview)
  const setPreview = useThemeStore((s) => s.setPreview)
  const saveCustomTheme = useThemeStore((s) => s.saveCustomTheme)
  const [editorMessage, setEditorMessage] = useState('')
  const [importMessage, setImportMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const themes = allThemes(customThemes)
  const current = findTheme(settings.appThemeId, customThemes)

  // Leaving the page drops any unsaved preview.
  useEffect(() => () => setPreview(null), [setPreview])

  async function choose(theme: Theme) {
    if (preview && !window.confirm('You have unsaved changes to this theme. Switch anyway and lose them?')) return
    setPreview(null)
    setEditorMessage('')
    await updateSettings({ appThemeId: theme.id })
  }

  async function importFile(file: File | undefined) {
    if (!file) return
    try {
      const theme = parseTheme(JSON.parse(await file.text()))
      const saved = await saveCustomTheme(theme)
      setPreview(null)
      await updateSettings({ appThemeId: saved.id })
      setImportMessage({ ok: true, text: `✓ “${saved.name}” added to My themes and now in use.` })
    } catch (e) {
      setImportMessage({
        ok: false,
        text: `! ${e instanceof SyntaxError ? 'That file couldn’t be read.' : (e as Error).message} Choose a ${THEME_FILE_EXTENSION} file.`,
      })
    }
  }

  return (
    <section aria-labelledby="themes-heading" className={styles.page}>
      <PageHeading>
        <span id="themes-heading">Themes</span>
      </PageHeading>
      <p className={styles.intro}>Choose how Staffroom looks. Pick a ready-made theme, then make it your own.</p>

      <section className={styles.section} aria-labelledby="choose-heading">
        <h2 id="choose-heading" className={styles.sectionHeading}>
          Choose a theme
        </h2>
        <ThemeGallery themes={themes} selectedId={current.id} extraFonts={extraFonts} onChoose={(t) => void choose(t)} />
        <label className={styles.field}>
          <span>Open a theme file</span>
          <span className={styles.hintSmall}>A {THEME_FILE_EXTENSION} file someone shared with you.</span>
          <input
            type="file"
            accept={`${THEME_FILE_EXTENSION},application/json,.json`}
            onChange={(e) => {
              void importFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
        {importMessage && (
          <p role="status" className={importMessage.ok ? styles.ok : styles.issue}>
            {importMessage.text}
          </p>
        )}
      </section>

      <section className={styles.section} aria-labelledby="custom-heading">
        <h2 id="custom-heading" className={styles.sectionHeading}>
          Make it yours: {current.name}
        </h2>
        <ThemeEditor
          key={current.id}
          base={current}
          extraFonts={extraFonts}
          message={editorMessage}
          onMessage={setEditorMessage}
        />
      </section>

      <section className={styles.section} aria-labelledby="resource-heading">
        <h2 id="resource-heading" className={styles.sectionHeading}>
          Slides and worksheets
        </h2>
        <label className={styles.field}>
          <span>Theme for things you make and export</span>
          <span className={styles.hintSmall}>
            Can be different from the app. You’ll be able to set one per class later.
          </span>
          <select
            value={findTheme(settings.defaultResourceThemeId, customThemes).id}
            onChange={(e) => void updateSettings({ defaultResourceThemeId: e.target.value })}
          >
            {themes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className={styles.section} aria-labelledby="fonts-heading">
        <h2 id="fonts-heading" className={styles.sectionHeading}>
          More fonts
        </h2>
        <FontManager />
      </section>
    </section>
  )
}
