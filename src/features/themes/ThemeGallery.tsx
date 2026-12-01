import { useState, type CSSProperties } from 'react'
import { fontStack, type FontInfo } from './fonts'
import type { Theme } from './types'
import styles from './Themes.module.css'

type Filter = 'all' | 'light' | 'dark' | 'readable' | 'mine'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'readable', label: 'Easy to read' },
  { id: 'mine', label: 'My themes' },
]

const READABLE_FONTS = ['Lexend', 'Atkinson Hyperlegible', 'OpenDyslexic', 'Andika']

function matches(theme: Theme, filter: Filter): boolean {
  switch (filter) {
    case 'light':
    case 'dark':
      return theme.mode === filter
    case 'readable':
      return READABLE_FONTS.includes(theme.fonts.body) || theme.textSize >= 18
    case 'mine':
      return Boolean(theme.custom)
    default:
      return true
  }
}

interface Props {
  themes: Theme[]
  selectedId: string
  extraFonts: FontInfo[]
  onChoose: (theme: Theme) => void
}

export function ThemeGallery({ themes, selectedId, extraFonts, onChoose }: Props) {
  const [filter, setFilter] = useState<Filter>('all')
  const shown = themes.filter((t) => matches(t, filter))

  return (
    <div>
      <div className={styles.filters} role="group" aria-label="Show themes">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={styles.chip}
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className={styles.empty}>
          {filter === 'mine'
            ? 'You haven’t made any themes yet. Pick one below, change it in “Make it yours”, then save it.'
            : 'No themes match.'}
        </p>
      ) : (
        <ul className={styles.gallery}>
          {shown.map((theme) => (
            <li key={theme.id}>
              <button
                type="button"
                className={styles.themeCard}
                aria-pressed={theme.id === selectedId}
                onClick={() => onChoose(theme)}
              >
                <ThemeSwatch theme={theme} extraFonts={extraFonts} />
                <span className={styles.themeName}>{theme.name}</span>
                {theme.description && <span className={styles.themeDesc}>{theme.description}</span>}
                <span className={styles.themeMeta}>
                  {theme.fonts.heading}
                  {theme.fonts.body !== theme.fonts.heading && ` + ${theme.fonts.body}`} ·{' '}
                  {theme.mode === 'dark' ? 'Dark' : 'Light'}
                </span>
                {theme.id === selectedId && <span className={styles.inUse}>✓ In use</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** A tiny picture of the theme, drawn in the theme's own colours and fonts (data, not hard-coded). */
export function ThemeSwatch({ theme, extraFonts = [] }: { theme: Theme; extraFonts?: FontInfo[] }) {
  const c = theme.colours
  const box: CSSProperties = {
    background: c.paper,
    color: c.text,
    borderRadius: Math.min(theme.shape.radius, 16),
    fontFamily: fontStack(theme.fonts.body, extraFonts),
  }
  return (
    <span className={styles.swatch} style={box} aria-hidden="true">
      <span
        className={styles.swatchCard}
        style={{
          background: c.surface,
          borderColor: theme.shape.borderWidth > 1 ? c.text : c.border,
          borderWidth: Math.max(1, Math.min(theme.shape.borderWidth, 3)),
          borderRadius: Math.min(theme.shape.radiusSmall, 12),
        }}
      >
        <span className={styles.swatchHeading} style={{ color: c.primary, fontFamily: fontStack(theme.fonts.heading, extraFonts) }}>
          {theme.headings === 'numbered-dot' && (
            <span className={styles.swatchDot} style={{ background: c.accent, boxShadow: `0 0 0 3px ${c.accentLight}` }} />
          )}
          Aa
        </span>
        <span className={styles.swatchText} style={{ color: c.muted }}>
          Lesson 3
        </span>
        <span
          className={styles.swatchButton}
          style={{ background: c.primary, color: c.surface, borderRadius: Math.min(theme.shape.radiusSmall, 10) }}
        >
          Start
        </span>
      </span>
      <span className={styles.swatchStrip}>
        {[c.primary, c.primaryTint, c.accent, c.accentLight].map((colour, i) => (
          <span key={i} style={{ background: colour }} />
        ))}
      </span>
    </span>
  )
}
