import { useState } from 'react'
import { canPickFolders, type DirectoryHandle } from '../platform/directory'
import ui from '../ui/controls.module.css'
import { formatWhen } from '../ui/dates'
import { useBackupStore } from './backupStore'

const reloadSoon = () => setTimeout(() => window.location.reload(), 1500)

/** Backup and restore controls (Settings, and the setup wizard). */
export function BackupPanel({ showRestore = true }: { showRestore?: boolean }) {
  const s = useBackupStore()
  const [choices, setChoices] = useState<{ folder: DirectoryHandle; names: string[] } | null>(null)
  const [selected, setSelected] = useState('')
  const supported = canPickFolders()

  async function startRestore() {
    if (s.folder) {
      const names = await s.listFolderBackups()
      if (names.length) {
        setChoices({ folder: s.folder, names })
        setSelected(names[0])
        return
      }
    }
    const found = await s.pickFolderAndListBackups()
    if (found) {
      setChoices(found)
      setSelected(found.names[0])
    }
  }

  async function confirmRestore() {
    if (!choices) return
    const label = selected.replace('staffroom-backup-', '').replace('.json', '')
    if (!window.confirm(`Replace everything in Staffroom on this device with the backup from ${label}?`)) return
    if (await s.restoreFromFolder(selected, choices.folder)) reloadSoon()
  }

  async function restoreFile(file: File | undefined) {
    if (!file) return
    if (!window.confirm('Replace everything in Staffroom on this device with this backup file?')) return
    if (await s.restoreFromFile(file)) reloadSoon()
  }

  return (
    <div className={ui.card}>
      <h2 className={ui.cardHeading}>Backup</h2>
      <p className={ui.muted}>
        Staffroom keeps your work in this browser. If the browser is reset (school laptops sometimes are), a backup brings
        it all back. Your AI keys are never included.
      </p>

      {supported ? (
        s.folder ? (
          <>
            <p className={ui.text}>
              Backing up to the folder <strong>{s.folder.name}</strong>, automatically the first time you open Staffroom
              each day. The last 14 backups are kept.
            </p>
            <p className={s.lastBackupAt ? ui.ok : ui.issue}>
              {s.lastBackupAt ? `✓ Last backup ${formatWhen(s.lastBackupAt)}` : '! Not backed up yet'}
            </p>
            <div className={ui.row}>
              <button type="button" className={ui.primary} disabled={s.busy} onClick={() => void s.backUpNow()}>
                Back up now
              </button>
              <button type="button" className={ui.secondary} disabled={s.busy} onClick={() => void s.chooseFolder()}>
                Change folder
              </button>
            </div>
          </>
        ) : (
          <>
            <p className={ui.text}>
              Choose a folder inside your <strong>OneDrive</strong> (or Google Drive) so your backups are also saved
              online. A new folder called “Staffroom backups” works well.
            </p>
            <div className={ui.row}>
              <button type="button" className={ui.primary} disabled={s.busy} onClick={() => void s.chooseFolder()}>
                Choose a backup folder
              </button>
            </div>
          </>
        )
      ) : (
        <p className={ui.issue}>
          ! This browser can’t save backups to a folder automatically. Use Chrome or Edge for that, or download a backup
          file below and keep it somewhere safe.
        </p>
      )}

      <div className={ui.row}>
        <button type="button" className={ui.secondary} disabled={s.busy} onClick={() => void s.downloadBackup()}>
          Download a backup file
        </button>
      </div>

      {showRestore && (
        <>
          <h3 className={ui.subheading}>Restore</h3>
          <p className={ui.muted}>Bring back your work from a backup. This replaces what’s on this device.</p>
          {choices ? (
            <div className={ui.rowEnd}>
              <label className={ui.field}>
                <span>Choose a backup</span>
                <select value={selected} onChange={(e) => setSelected(e.target.value)}>
                  {choices.names.map((n) => (
                    <option key={n} value={n}>
                      {n.replace('staffroom-backup-', '').replace('.json', '')}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className={ui.primary} disabled={s.busy} onClick={() => void confirmRestore()}>
                Restore this backup
              </button>
              <button type="button" className={ui.quiet} onClick={() => setChoices(null)}>
                Cancel
              </button>
            </div>
          ) : (
            supported && (
              <div className={ui.row}>
                <button type="button" className={ui.secondary} disabled={s.busy} onClick={() => void startRestore()}>
                  Restore from my backup folder
                </button>
              </div>
            )
          )}
          <label className={ui.field}>
            <span>Or restore from a downloaded backup file</span>
            <input
              type="file"
              accept=".json,application/json"
              disabled={s.busy}
              onChange={(e) => {
                void restoreFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        </>
      )}

      {s.message && (
        <p role="status" className={s.message.ok ? ui.ok : ui.issue}>
          {s.message.text}
        </p>
      )}
    </div>
  )
}
