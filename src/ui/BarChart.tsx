import { band, BAND_LABEL } from '../features/assess/analysis'
import styles from './BarChart.module.css'

interface Props {
  title: string
  labels: string[]
  values: number[]
  /** Show the band symbol next to each value (✓ ○ !), so colour is never the only clue. */
  showBands?: boolean
}

/** A simple, accessible percentage bar chart in theme colours (no chart library needed). */
export function BarChart({ title, labels, values, showBands = true }: Props) {
  return (
    <figure className={styles.chart}>
      <figcaption className={styles.title}>{title}</figcaption>
      <table className={styles.table}>
        <tbody>
          {labels.map((l, i) => {
            const v = Math.max(0, Math.min(100, values[i] ?? 0))
            const b = band(v)
            return (
              <tr key={`${l}-${i}`}>
                <th scope="row" className={styles.label}>
                  {l}
                </th>
                <td className={styles.barCell}>
                  <span className={styles.track} aria-hidden="true">
                    <span className={`${styles.bar} ${styles[b]}`} style={{ width: `${v}%` }} />
                  </span>
                </td>
                <td className={styles.value}>
                  {Math.round(v)}%{showBands && <span className={styles.bandText}> {BAND_LABEL[b]}</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </figure>
  )
}
