import { BUNDLED_FONTS, CATEGORY_LABELS, fontStack, type FontCategory, type FontInfo } from './fonts'
import styles from './Themes.module.css'

interface Props {
  label: string
  value: string
  extraFonts: FontInfo[]
  onChange: (name: string) => void
}

const ORDER: FontCategory[] = ['sans', 'rounded', 'display', 'handwriting', 'serif', 'mono']

export function FontSelect({ label, value, extraFonts, onChange }: Props) {
  const readable = BUNDLED_FONTS.filter((f) => f.readable)
  const known = [...BUNDLED_FONTS, ...extraFonts].some((f) => f.name === value)

  const option = (f: FontInfo) => (
    <option key={`${f.source}-${f.name}`} value={f.name} style={{ fontFamily: fontStack(f.name, extraFonts) }}>
      {f.name}
    </option>
  )

  return (
    <label className={styles.field}>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {!known && <option value={value}>{value} (not on this device)</option>}
        <optgroup label="Easy to read">{readable.map(option)}</optgroup>
        {ORDER.map((cat) => {
          const fonts = BUNDLED_FONTS.filter((f) => f.category === cat && !f.readable)
          return fonts.length ? (
            <optgroup key={cat} label={CATEGORY_LABELS[cat]}>
              {fonts.map(option)}
            </optgroup>
          ) : null
        })}
        {extraFonts.length > 0 && <optgroup label="Your fonts">{extraFonts.map(option)}</optgroup>}
      </select>
      <span className={styles.fontSample} style={{ fontFamily: fontStack(value, extraFonts) }}>
        The quick brown fox jumps over the lazy dog. 0123456789
      </span>
    </label>
  )
}
