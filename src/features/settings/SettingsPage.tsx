import { useEffect, useState, type FormEvent } from 'react'
import { PageHeading } from '../../ui/Heading'
import type { SettingsInput } from '../../data/settings'
import type { BankHolidayRegion, EmailProvider, Phase, TimetableMode } from '../../data/types'
import { requestPersistentStorage, type PersistState } from '../../platform/storage'
import { useSettingsStore } from './settingsStore'
import styles from './SettingsPage.module.css'
import { BackupPanel } from '../../sync/BackupPanel'
import { AiPanel } from '../../ai/AiPanel'
import { NotificationsPanel } from '../brief/NotificationsPanel'

const PHASES: { value: Phase; label: string }[] = [
  { value: 'primary', label: 'Primary' },
  { value: 'secondary', label: 'Secondary' },
  { value: 'sixth-form', label: 'Sixth form or college' },
  { value: 'all-through', label: 'All-through' },
  { value: 'other', label: 'Other' },
]

const REGIONS: { value: BankHolidayRegion; label: string }[] = [
  { value: 'england-and-wales', label: 'England and Wales' },
  { value: 'scotland', label: 'Scotland' },
  { value: 'northern-ireland', label: 'Northern Ireland' },
]

function toInput(s: ReturnType<typeof useSettingsStore.getState>['settings']): SettingsInput {
  const { id: _id, updatedAt: _updatedAt, ...rest } = s
  return rest
}

export function SettingsPage() {
  const settings = useSettingsStore((s) => s.settings)
  const updateSettings = useSettingsStore((s) => s.update)
  const [draft, setDraft] = useState<SettingsInput>(() => toInput(settings))
  const [subjectsText, setSubjectsText] = useState(settings.subjects.join('\n'))
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [persist, setPersist] = useState<PersistState | null>(null)

  useEffect(() => {
    void requestPersistentStorage().then(setPersist)
  }, [])

  function update<K extends keyof SettingsInput>(key: K, value: SettingsInput[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
    setSaveState('idle')
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setSaveState('saving')
    const subjects = subjectsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
    try {
      // Theme and font choices are managed on the Themes page, so leave them as they are.
      const { appThemeId: _a, defaultResourceThemeId: _r, extraGoogleFonts: _f, ...fields } = draft
      await updateSettings({ ...fields, subjects })
      setSaveState('saved')
    } catch {
      setSaveState('error')
    }
  }

  return (
    <section aria-labelledby="settings-heading" className={styles.page}>
      <PageHeading>
        <span id="settings-heading">Settings</span>
      </PageHeading>
      <p className={styles.intro}>
        Everything here is saved on this device only. You can change it at any time. To change how Staffroom
        looks, go to <a href="#/themes">Themes</a>. You can also <a href="#/setup">run the setup guide again</a>.
      </p>

      <form onSubmit={onSubmit} className={styles.form}>
        <fieldset className={styles.group}>
          <legend>About you</legend>
          <label className={styles.field}>
            <span>First name</span>
            <input
              value={draft.firstName}
              onChange={(e) => update('firstName', e.target.value)}
              autoComplete="given-name"
            />
          </label>
          <label className={styles.field}>
            <span>Role</span>
            <input
              value={draft.role}
              onChange={(e) => update('role', e.target.value)}
              placeholder="For example: Teacher of Computing"
            />
          </label>
          <label className={styles.field}>
            <span>Phase</span>
            <select value={draft.phase} onChange={(e) => update('phase', e.target.value as Phase)}>
              {PHASES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span>Subjects you teach</span>
            <span className={styles.hint}>One per line.</span>
            <textarea
              rows={4}
              value={subjectsText}
              onChange={(e) => {
                setSubjectsText(e.target.value)
                setSaveState('idle')
              }}
            />
          </label>
        </fieldset>

        <fieldset className={styles.group}>
          <legend>Your day</legend>
          <div className={styles.row}>
            <label className={styles.field}>
              <span>Working day starts</span>
              <input
                type="time"
                value={draft.workingHours.start}
                onChange={(e) => update('workingHours', { ...draft.workingHours, start: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>School day ends</span>
              <input
                type="time"
                value={draft.workingHours.end}
                onChange={(e) => update('workingHours', { ...draft.workingHours, end: e.target.value })}
              />
            </label>
          </div>
          <div className={styles.row}>
            <label className={styles.field}>
              <span>Stop working at</span>
              <input
                type="time"
                value={draft.stopWorkingTime}
                onChange={(e) => update('stopWorkingTime', e.target.value)}
              />
            </label>
            <label className={styles.field}>
              <span>Morning brief at</span>
              <input
                type="time"
                value={draft.morningBriefTime}
                onChange={(e) => update('morningBriefTime', e.target.value)}
              />
            </label>
          </div>
          <label className={styles.field}>
            <span>Lesson length (minutes)</span>
            <input
              type="number"
              min={20}
              max={180}
              step={5}
              value={draft.lessonLengthMinutes}
              onChange={(e) => update('lessonLengthMinutes', Number(e.target.value) || 60)}
            />
          </label>
        </fieldset>

        <fieldset className={styles.group}>
          <legend>Calendar</legend>
          <label className={styles.field}>
            <span>Timetable</span>
            <select
              value={draft.timetableMode}
              onChange={(e) => update('timetableMode', e.target.value as TimetableMode)}
            >
              <option value="weekly">Same every week</option>
              <option value="weekAB">Week A and Week B</option>
            </select>
          </label>
          {draft.timetableMode === 'weekAB' && (
            <label className={styles.field}>
              <span>A date in a Week A</span>
              <span className={styles.hint}>Any Monday that starts a Week A. Staffroom works out the rest.</span>
              <input
                type="date"
                value={draft.weekAStartDate ?? ''}
                onChange={(e) => update('weekAStartDate', e.target.value || undefined)}
              />
            </label>
          )}
          <label className={styles.field}>
            <span>Bank holidays for</span>
            <select
              value={draft.bankHolidayRegion}
              onChange={(e) => update('bankHolidayRegion', e.target.value as BankHolidayRegion)}
            >
              {REGIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        </fieldset>

        <fieldset className={styles.group}>
          <legend>Email</legend>
          <label className={styles.field}>
            <span>Your email is in</span>
            <select
              value={draft.emailProvider}
              onChange={(e) => update('emailProvider', e.target.value as EmailProvider)}
            >
              <option value="outlook">Outlook</option>
              <option value="gmail">Gmail</option>
            </select>
          </label>
        </fieldset>

        <div className={styles.actions}>
          <button type="submit" className={styles.primary} disabled={saveState === 'saving'}>
            Save settings
          </button>
          <span role="status" className={styles.saveStatus}>
            {saveState === 'saved' && '✓ Saved'}
            {saveState === 'error' && "! Couldn't save. Please try again."}
          </span>
        </div>
      </form>

      <div className={styles.backup}>
        <NotificationsPanel />
      </div>
      <div className={styles.backup}>
        <BackupPanel />
      </div>
      <div className={styles.backup}>
        <AiPanel />
      </div>

      <p className={styles.storage}>
        {persist === 'persisted' && '✓ Your browser will keep Staffroom’s data safe on this device.'}
        {persist === 'not-persisted' &&
          '! Your browser may clear Staffroom’s data if the device runs low on space. Installing the app helps. Backups are coming soon.'}
      </p>
    </section>
  )
}
