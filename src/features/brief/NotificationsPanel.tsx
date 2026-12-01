import { useState } from 'react'
import { notifyPermission, requestNotifyPermission } from '../../platform/notify'
import ui from '../../ui/controls.module.css'
import { useSettingsStore } from '../settings/settingsStore'

export function NotificationsPanel() {
  const settings = useSettingsStore((s) => s.settings)
  const [perm, setPerm] = useState(notifyPermission())
  return (
    <div className={ui.card}>
      <h2 className={ui.cardHeading}>Morning brief and wrap-up</h2>
      <p className={ui.muted}>
        On school days (never in holidays), Today shows a morning brief the first time you open Staffroom, and a wrap-up
        from {settings.stopWorkingTime}. Change the times under “Your day” above.
      </p>
      {perm === 'granted' ? (
        <p className={ui.ok}>
          ✓ Notifications are on: at {settings.morningBriefTime} and {settings.stopWorkingTime}, while Staffroom is open.
        </p>
      ) : perm === 'denied' ? (
        <p className={ui.issue}>
          ! Notifications are blocked for Staffroom. To allow them, click the padlock or settings icon next to the address,
          then allow Notifications.
        </p>
      ) : perm === 'unsupported' ? (
        <p className={ui.muted}>This browser can’t show notifications. The cards on Today still work.</p>
      ) : (
        <div className={ui.row}>
          <button type="button" className={ui.primary} onClick={() => void requestNotifyPermission().then(setPerm)}>
            Turn on notifications
          </button>
        </div>
      )}
      <h3 className={ui.subheading}>Open Staffroom automatically when you sign in</h3>
      <p className={ui.muted}>
        Notifications only arrive while Staffroom is open. If you installed it as an app, your browser may be able to start it
        when you sign in to Windows:
      </p>
      <ul>
        <li>
          <strong>Edge:</strong> go to <code>edge://apps</code>, click the three dots on Staffroom (or “Details”) and turn on
          “Start app when you sign in”.
        </li>
        <li>
          <strong>Chrome:</strong> go to <code>chrome://apps</code>, right-click Staffroom, choose “App settings” and turn on
          “Start app when you sign in”, if your version offers it.
        </li>
      </ul>
      <p className={ui.hint}>School laptops sometimes block this. If so, pin Staffroom to the taskbar and open it first thing.</p>
    </div>
  )
}
