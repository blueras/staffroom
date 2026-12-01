import ui from '../ui/controls.module.css'
import { backupIsOverdue, useBackupStore } from './backupStore'
import styles from './BackupBanner.module.css'

/** A gentle reminder at the top of the app when backups aren't set up or are out of date. */
export function BackupBanner() {
  const s = useBackupStore()
  if (!s.ready || s.nagDismissed || s.busy) return null

  const overdue = backupIsOverdue(s.lastBackupAt)
  let text: string | null = null
  let action: { label: string; run: () => void } | null = null

  if (s.access === 'unsupported') {
    if (overdue) {
      text = 'Your work is only saved in this browser. Download a backup file and keep it somewhere safe.'
      action = { label: 'Download backup', run: () => void s.downloadBackup() }
    }
  } else if (!s.folder) {
    text = 'Backups aren’t set up yet. If this browser is reset, your work could be lost.'
    action = { label: 'Choose a backup folder', run: () => void s.chooseFolder() }
  } else if (s.access === 'needs-click' && overdue) {
    text = 'Time for a backup. Your browser needs one click to let Staffroom use your backup folder.'
    action = { label: 'Back up now', run: () => void s.backUpNow() }
  } else if (overdue) {
    text = 'Your last backup is more than 2 days old.'
    action = { label: 'Back up now', run: () => void s.backUpNow() }
  }

  if (!text || !action) return null
  return (
    <div className={styles.banner} role="region" aria-label="Backup reminder">
      <p className={styles.text}>! {text}</p>
      <div className={ui.row}>
        <button type="button" className={ui.primary} onClick={action.run}>
          {action.label}
        </button>
        <button type="button" className={ui.quiet} onClick={s.dismissNag}>
          Not now
        </button>
      </div>
    </div>
  )
}
