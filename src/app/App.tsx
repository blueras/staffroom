import styles from './App.module.css'
import { UpdatePrompt } from './UpdatePrompt'

export function App() {
  return (
    <main className={styles.page}>
      <section className={styles.card} aria-labelledby="welcome-heading">
        <h1 id="welcome-heading" className={styles.heading}>
          <span className={styles.dot} aria-hidden="true" />
          Hello, Staffroom
        </h1>
        <p className={styles.lead}>
          Your planning, resources, presenting and admin, all in one place. More is on the way.
        </p>
        <p className={styles.caption}>Version {__APP_VERSION__}</p>
      </section>
      <UpdatePrompt />
    </main>
  )
}
