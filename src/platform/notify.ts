/** Browser notifications (only while Staffroom is open: a web app can't wake itself up). */
export type NotifyPermission = 'granted' | 'denied' | 'default' | 'unsupported'

export function notifyPermission(): NotifyPermission {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
}

export async function requestNotifyPermission(): Promise<NotifyPermission> {
  if (typeof Notification === 'undefined') return 'unsupported'
  return Notification.requestPermission()
}

export function notify(title: string, body: string, onClick?: () => void): boolean {
  if (notifyPermission() !== 'granted') return false
  try {
    const n = new Notification(title, { body, icon: `${import.meta.env.BASE_URL}icons/icon-192.png`, tag: title })
    n.onclick = () => {
      window.focus()
      onClick?.()
      n.close()
    }
    return true
  } catch {
    return false
  }
}
