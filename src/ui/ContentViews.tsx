import type { CSSProperties, ReactNode } from 'react'
import type { Block, Sheet, Slide } from '../data/content'
import { themeToCssVars } from '../features/themes/applyTheme'
import type { FontInfo } from '../features/themes/fonts'
import type { Theme } from '../features/themes/types'
import styles from './ContentViews.module.css'
import { BarChart } from './BarChart'

/** Wraps content in a theme's tokens, so a resource can look different from the app. */
export function Themed({ theme, extraFonts, children, className }: { theme: Theme; extraFonts?: FontInfo[]; children: ReactNode; className?: string }) {
  const vars = themeToCssVars(theme, extraFonts) as CSSProperties
  return (
    <div
      className={`${styles.themed} ${className ?? ''}`}
      style={vars}
      data-headings={theme.headings}
      data-decoration={theme.graphics.decoration}
    >
      {children}
    </div>
  )
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'paragraph':
            return <p key={i}>{b.text}</p>
          case 'callout':
            return (
              <p key={i} className={styles.callout}>
                {b.text}
              </p>
            )
          case 'bullets':
            return (
              <ul key={i}>
                {b.items.map((it, j) => (
                  <li key={j}>{it}</li>
                ))}
              </ul>
            )
          case 'numbered':
            return (
              <ol key={i}>
                {b.items.map((it, j) => (
                  <li key={j}>{it}</li>
                ))}
              </ol>
            )
          case 'lines':
            return (
              <div key={i} className={styles.lines} aria-hidden="true">
                {Array.from({ length: b.count }, (_, j) => (
                  <span key={j} />
                ))}
              </div>
            )
          case 'table':
            return (
              <table key={i} className={styles.table}>
                <tbody>
                  {b.rows.map((r, j) => (
                    <tr key={j}>
                      {r.map((c, k) =>
                        b.header && j === 0 ? (
                          <th key={k} scope="col">
                            {c}
                          </th>
                        ) : (
                          <td key={k}>{c}</td>
                        ),
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          case 'chart':
            return <BarChart key={i} title={b.title} labels={b.labels} values={b.values} />
          default:
            return null
        }
      })}
    </>
  )
}

interface SlideProps {
  slide: Slide
  number?: number
  revealed?: boolean
  /** Board mode: bigger type, for the classroom screen. */
  board?: boolean
}

/** A 16:9 slide. Notes are never rendered here (they belong to the presenter only). */
export function SlideView({ slide, number, revealed = false, board = false }: SlideProps) {
  return (
    <div className={`${styles.slide} ${board ? styles.board : ''}`}>
      <div className={styles.slideInner}>
        <h2 className={styles.slideTitle}>
          <span className={styles.dot} aria-hidden="true">
            {number ?? ''}
          </span>
          {slide.title}
        </h2>
        <div className={styles.slideBody}>
          <Blocks blocks={slide.blocks} />
          {slide.reveal && (
            <p className={revealed ? styles.reveal : styles.revealHidden}>
              {revealed ? slide.reveal : 'Answer hidden'}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

/** A printable sheet (worksheet, plan or handout). */
export function SheetView({ sheet }: { sheet: Sheet }) {
  return (
    <article className={styles.sheet}>
      <header className={styles.sheetHead}>
        <h1 className={styles.sheetTitle}>{sheet.title}</h1>
        {sheet.subtitle && <p className={styles.subtitle}>{sheet.subtitle}</p>}
      </header>
      {sheet.sections.map((s, i) => (
        <section key={i} className={styles.section}>
          <h2 className={styles.sectionHeading}>
            <span className={styles.dot} aria-hidden="true">
              {i + 1}
            </span>
            {s.heading}
          </h2>
          <Blocks blocks={s.blocks} />
        </section>
      ))}
    </article>
  )
}
