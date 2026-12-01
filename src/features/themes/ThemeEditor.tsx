import { useState } from 'react'
import { downloadTextFile } from '../../platform/files'
import { useSettingsStore } from '../settings/settingsStore'
import { checkTheme, isHexColour, PICKER_FALLBACK } from './contrast'
import type { FontInfo } from './fonts'
import { FontSelect } from './FontSelect'
import { serialiseTheme, themeFileName } from './themeFile'
import { useThemeStore } from './themeStore'
import { SheetView, SlideView, Themed } from '../../ui/ContentViews'
import { ExportButtons } from '../../export/ExportButtons'
import { SAMPLE_SHEET, SAMPLE_SLIDE } from './samples'
import { COLOUR_KEYS, COLOUR_LABELS, type ColourKey, type Theme } from './types'
import styles from './Themes.module.css'

interface Props {
  /** The saved theme being customised. */
  base: Theme
  extraFonts: FontInfo[]
  /** Kept by the parent so it survives switching to a newly saved theme. */
  message: string
  onMessage: (message: string) => void
}

export function ThemeEditor({ base, extraFonts, message, onMessage: setMessage }: Props) {
  const preview = useThemeStore((s) => s.preview)
  const setPreview = useThemeStore((s) => s.setPreview)
  const saveCustomTheme = useThemeStore((s) => s.saveCustomTheme)
  const deleteCustomTheme = useThemeStore((s) => s.deleteCustomTheme)
  const updateSettings = useSettingsStore((s) => s.update)

  const draft = preview ?? base
  const dirty = preview !== null
  const issues = checkTheme(draft)

  function change(next: Partial<Theme>) {
    setPreview({ ...draft, ...next })
    setMessage('')
  }
  const setColour = (key: ColourKey, value: string) => change({ colours: { ...draft.colours, [key]: value } })

  async function saveAs(name: string) {
    const saved = await saveCustomTheme({ ...draft, id: crypto.randomUUID(), name, custom: true })
    await updateSettings({ appThemeId: saved.id })
    setPreview(null)
    setMessage(`✓ Saved as “${saved.name}” and now in use.`)
  }

  async function saveChanges() {
    await saveCustomTheme(draft)
    setPreview(null)
    setMessage('✓ Changes saved.')
  }

  async function remove() {
    if (!window.confirm(`Delete “${base.name}”? This can’t be undone.`)) return
    setPreview(null)
    await deleteCustomTheme(base.id)
    setMessage('✓ Theme deleted. Staffroom is back to the Calm theme.')
  }

  const suggestedName = draft.name === base.name && !base.custom ? `My ${base.name}` : draft.name

  return (
    <div className={styles.editor}>
      <p className={styles.hint}>
        Changes show straight away across Staffroom. Nothing is kept until you save
        {base.custom ? '' : ', and built-in themes are never changed: saving makes your own copy'}.
      </p>

      <div className={styles.editorGrid}>
        <fieldset className={styles.subgroup}>
          <legend>Name and mode</legend>
          <label className={styles.field}>
            <span>Theme name</span>
            <input value={draft.name} maxLength={80} onChange={(e) => change({ name: e.target.value })} />
          </label>
          <div className={styles.radioRow} role="radiogroup" aria-label="Light or dark">
            {(['light', 'dark'] as const).map((m) => (
              <label key={m} className={styles.radio}>
                <input type="radio" name="mode" checked={draft.mode === m} onChange={() => change({ mode: m })} />
                {m === 'light' ? 'Light' : 'Dark'}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.subgroup}>
          <legend>Fonts and text</legend>
          <FontSelect
            label="Headings"
            value={draft.fonts.heading}
            extraFonts={extraFonts}
            onChange={(heading) => change({ fonts: { ...draft.fonts, heading } })}
          />
          <FontSelect
            label="Body text"
            value={draft.fonts.body}
            extraFonts={extraFonts}
            onChange={(body) => change({ fonts: { ...draft.fonts, body } })}
          />
          <FontSelect
            label="Slides (for exports)"
            value={draft.fonts.slide}
            extraFonts={extraFonts}
            onChange={(slide) => change({ fonts: { ...draft.fonts, slide } })}
          />
          <label className={styles.field}>
            <span>Text size: {draft.textSize}px</span>
            <input
              type="range"
              min={14}
              max={22}
              value={draft.textSize}
              onChange={(e) => change({ textSize: Number(e.target.value) })}
            />
          </label>
        </fieldset>

        <fieldset className={styles.subgroup}>
          <legend>Shape and feel</legend>
          <label className={styles.field}>
            <span>Corner roundness: {draft.shape.radius}px</span>
            <input
              type="range"
              min={0}
              max={32}
              value={draft.shape.radius}
              onChange={(e) => {
                const radius = Number(e.target.value)
                change({ shape: { ...draft.shape, radius, radiusSmall: Math.round(radius * 0.6) } })
              }}
            />
          </label>
          <label className={styles.field}>
            <span>Border thickness: {draft.shape.borderWidth}px</span>
            <input
              type="range"
              min={0}
              max={4}
              value={draft.shape.borderWidth}
              onChange={(e) => change({ shape: { ...draft.shape, borderWidth: Number(e.target.value) } })}
            />
          </label>
          <label className={styles.field}>
            <span>Shadows</span>
            <select
              value={draft.shape.shadow}
              onChange={(e) => change({ shape: { ...draft.shape, shadow: e.target.value as Theme['shape']['shadow'] } })}
            >
              <option value="none">None</option>
              <option value="soft">Soft</option>
              <option value="strong">Strong</option>
              <option value="block">Bold block</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Spacing</span>
            <select value={draft.density} onChange={(e) => change({ density: e.target.value as Theme['density'] })}>
              <option value="compact">Compact</option>
              <option value="comfortable">Comfortable</option>
              <option value="roomy">Roomy</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Headings</span>
            <select value={draft.headings} onChange={(e) => change({ headings: e.target.value as Theme['headings'] })}>
              <option value="numbered-dot">With an accent dot</option>
              <option value="underline">Underlined</option>
              <option value="plain">Plain</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Background pattern</span>
            <select
              value={draft.graphics.decoration}
              onChange={(e) =>
                change({
                  graphics: { ...draft.graphics, decoration: e.target.value as Theme['graphics']['decoration'] },
                })
              }
            >
              <option value="rings">Soft rings</option>
              <option value="dots">Dots</option>
              <option value="none">None</option>
            </select>
          </label>
          <label className={styles.check}>
            <input type="checkbox" checked={draft.motion} onChange={(e) => change({ motion: e.target.checked })} />
            Gentle animations
          </label>
        </fieldset>

        <fieldset className={`${styles.subgroup} ${styles.wide}`}>
          <legend>Colours</legend>
          <div className={styles.colourGrid}>
            {COLOUR_KEYS.map((key) => (
              <ColourField key={key} label={COLOUR_LABELS[key]} value={draft.colours[key]} onChange={(v) => setColour(key, v)} />
            ))}
          </div>
        </fieldset>
      </div>

      <div className={styles.previewArea}>
        <h3 className={styles.subheading}>Preview: slides and worksheets</h3>
        <Themed theme={draft} extraFonts={extraFonts} className={styles.previews}>
          <div className={styles.previewSlide}>
            <SlideView slide={SAMPLE_SLIDE} number={1} revealed />
          </div>
          <div className={styles.previewSheet}>
            <SheetView sheet={SAMPLE_SHEET} />
          </div>
        </Themed>
        <ExportButtons title={`${draft.name} sample`} theme={draft} slides={[SAMPLE_SLIDE]} sheet={SAMPLE_SHEET} />
      </div>

      <div className={styles.checks} aria-live="polite">
        <h3 className={styles.subheading}>Readability check</h3>
        {issues.length === 0 ? (
          <p className={styles.ok}>✓ All text is easy to read, and the colours are colour-blind friendly.</p>
        ) : (
          <ul className={styles.issueList}>
            {issues.map((i) => (
              <li key={i.id} className={styles.issue}>
                ! {i.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.actions}>
        {base.custom ? (
          <>
            <button type="button" className={styles.primary} disabled={!dirty} onClick={() => void saveChanges()}>
              Save changes
            </button>
            <button type="button" className={styles.secondary} onClick={() => void saveAs(`${draft.name} (copy)`)}>
              Save as a copy
            </button>
          </>
        ) : (
          <button type="button" className={styles.primary} onClick={() => void saveAs(suggestedName)}>
            Save as my theme
          </button>
        )}
        <button type="button" className={styles.secondary} disabled={!dirty} onClick={() => setPreview(null)}>
          Undo changes
        </button>
        <button
          type="button"
          className={styles.secondary}
          onClick={() => downloadTextFile(themeFileName(draft), serialiseTheme(draft), 'application/json')}
        >
          Download theme file
        </button>
        {base.custom && (
          <button type="button" className={styles.danger} onClick={() => void remove()}>
            Delete theme
          </button>
        )}
      </div>
      <p role="status" className={styles.ok}>
        {message || (dirty ? '! Unsaved changes' : '')}
      </p>
    </div>
  )
}

function ColourField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value)
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    setText(value)
  }
  return (
    <div className={styles.colourField}>
      <label className={styles.colourLabel}>
        <input
          type="color"
          value={isHexColour(value) ? value.toLowerCase() : PICKER_FALLBACK}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
        />
        <span>{label}</span>
      </label>
      <input
        className={styles.hexInput}
        aria-label={`${label} colour code`}
        value={text}
        maxLength={7}
        spellCheck={false}
        onChange={(e) => {
          const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`
          setText(v)
          if (isHexColour(v)) onChange(v.toUpperCase())
        }}
      />
    </div>
  )
}
