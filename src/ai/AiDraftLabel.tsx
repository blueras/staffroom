import ui from '../ui/controls.module.css'
import styles from './AiDraftLabel.module.css'

/** "AI draft" until the teacher approves it (CLAUDE.md rule 3). */
export function AiDraftLabel({ provider, onApprove }: { provider?: string; onApprove?: () => void }) {
  return (
    <div className={styles.label} role="note">
      <span>
        <strong>! AI draft</strong>
        {provider && ` from ${provider}`}. Check it before you use it.
      </span>
      {onApprove && (
        <button type="button" className={ui.secondary} onClick={onApprove}>
          ✓ I’ve checked it
        </button>
      )}
    </div>
  )
}
