import { useEffect } from 'react'
import { go } from '../../app/useHashRoute'
import { getMeta, setMeta } from '../../data/meta'
import { notify } from '../../platform/notify'
import { usePlannerStore } from '../planner/plannerStore'
import { toISODate } from '../planner/dates'
import { useSettingsStore } from '../settings/settingsStore'
import { briefNotificationText, notificationDue, type BriefKind } from './brief'

const KEYS: Record<BriefKind, string> = { morning: 'briefNotified', wrapUp: 'wrapNotified' }

/** While Staffroom is open, checks every 30 seconds whether the brief or wrap-up notification is due. */
export function useBriefNotifications(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    const check = async () => {
      const planner = usePlannerStore.getState()
      if (!planner.ready) return
      const settings = useSettingsStore.getState().settings
      const now = new Date()
      for (const kind of ['morning', 'wrapUp'] as const) {
        if (!notificationDue(kind, now, settings, planner, await getMeta<string>(KEYS[kind]))) continue
        await setMeta(KEYS[kind], toISODate(now))
        const { title, body } = briefNotificationText(kind, now, settings, planner)
        notify(title, body, () => go('today'))
      }
    }
    void check()
    const t = setInterval(() => void check(), 30_000)
    return () => clearInterval(t)
  }, [enabled])
}
