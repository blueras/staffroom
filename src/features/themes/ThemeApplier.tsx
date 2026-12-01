import { useEffect } from 'react'
import { applyTheme } from './applyTheme'
import { useActiveTheme, useThemeStore } from './themeStore'

/** Keeps the page's CSS variables in step with the chosen (or previewed) theme. */
export function ThemeApplier() {
  const theme = useActiveTheme()
  const extraFonts = useThemeStore((s) => s.extraFonts)
  useEffect(() => {
    applyTheme(theme, extraFonts)
  }, [theme, extraFonts])
  return null
}
