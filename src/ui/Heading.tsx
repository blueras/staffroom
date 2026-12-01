import type { ReactNode } from 'react'
import styles from './Heading.module.css'

/** Page heading with the accent dot (no headings in boxes — CLAUDE.md §7). */
export function PageHeading({ children }: { children: ReactNode }) {
  return (
    <h1 className={styles.heading}>
      <span className={styles.dot} aria-hidden="true" />
      {children}
    </h1>
  )
}
