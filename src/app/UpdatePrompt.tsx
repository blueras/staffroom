import { useRegisterSW } from 'virtual:pwa-register/react'
import styles from './UpdatePrompt.module.css'

/** Shows "New version ready, reload" when a new build has been downloaded. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null

  return (
    <div className={styles.toast} role="status">
      <span>New version ready.</span>
      <button className={styles.primary} onClick={() => updateServiceWorker(true)}>
        Reload
      </button>
      <button className={styles.secondary} onClick={() => setNeedRefresh(false)}>
        Later
      </button>
    </div>
  )
}
