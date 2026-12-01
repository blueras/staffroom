import { useEffect } from 'react'
import styles from './App.module.css'
import { UpdatePrompt } from './UpdatePrompt'
import { useHashRoute, type Route } from './useHashRoute'
import { HomePage } from '../features/home/HomePage'
import { SettingsPage } from '../features/settings/SettingsPage'
import { useSettingsStore } from '../features/settings/settingsStore'

const NAV: { route: Route; label: string }[] = [
  { route: 'home', label: 'Home' },
  { route: 'settings', label: 'Settings' },
]

export function App() {
  const route = useHashRoute()
  const status = useSettingsStore((s) => s.status)
  const load = useSettingsStore((s) => s.load)

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className={styles.shell}>
      <nav className={styles.sidebar} aria-label="Main">
        <p className={styles.brand}>
          <span className={styles.brandDot} aria-hidden="true" />
          Staffroom
        </p>
        <ul className={styles.navList}>
          {NAV.map((item) => (
            <li key={item.route}>
              <a
                className={styles.navLink}
                href={`#/${item.route}`}
                aria-current={route === item.route ? 'page' : undefined}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <main className={styles.main}>
        {status === 'loading' && <p role="status">Loading…</p>}
        {status === 'error' && (
          <p role="alert" className={styles.error}>
            ! Staffroom couldn't open its storage. If you're in a private or guest window, open it in a normal
            window instead.
          </p>
        )}
        {status === 'ready' && (route === 'settings' ? <SettingsPage /> : <HomePage />)}
      </main>
      <UpdatePrompt />
    </div>
  )
}
