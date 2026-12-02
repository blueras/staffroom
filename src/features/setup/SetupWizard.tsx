import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { BackupPanel } from '../../sync/BackupPanel'
import { AiPanel } from '../../ai/AiPanel'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { CalendarImport } from '../planner/CalendarImport'
import { ClassesEditor } from '../planner/ClassesEditor'
import { PeriodsEditor } from '../planner/PeriodsEditor'
import { TimetableGrid } from '../planner/TimetableGrid'
import { WeekPatternSettings } from '../planner/TimetablePage'
import { useSettingsStore } from '../settings/settingsStore'
import { specLabel, useSpecStore } from '../specs/specStore'
import { ThemeGallery } from '../themes/ThemeGallery'
import { allThemes, findTheme, useThemeStore } from '../themes/themeStore'
import type { Phase } from '../../data/types'
import { COMMON_SUBJECTS } from './subjects'
import styles from './Setup.module.css'

const STEPS = ['Welcome', 'What you teach', 'Specifications', 'Classes and calendar', 'Make it yours', 'Connect'] as const

/** First-run setup: six steps, every one skippable, all editable later in the app. */
export function SetupWizard() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const [step, setStep] = useState(0)

  useEffect(() => {
    document.getElementById('setup-step-heading')?.focus()
  }, [step])

  async function finish() {
    await update({ setupComplete: true })
    window.location.hash = '#/today'
  }

  const content: ReactNode[] = [<Welcome key="0" />, <Teach key="1" />, <Specs key="2" />, <Classes key="3" />, <Looks key="4" />, <Connect key="5" />]
  const last = step === STEPS.length - 1

  return (
    <section aria-labelledby="setup-heading" className={styles.page}>
      <div className={styles.top}>
        <PageHeading>
          <span id="setup-heading">Set up Staffroom</span>
        </PageHeading>
        <button type="button" className={ui.quiet} onClick={() => void finish()}>
          Skip setup for now
        </button>
      </div>

      <nav aria-label="Setup steps">
        <ol className={styles.steps}>
          {STEPS.map((name, i) => (
            <li key={name}>
              <button
                type="button"
                className={styles.stepButton}
                aria-current={i === step ? 'step' : undefined}
                onClick={() => setStep(i)}
              >
                <span className={styles.stepNumber}>{i + 1}</span>
                <span>{name}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className={styles.body}>
        <h2 id="setup-step-heading" tabIndex={-1} className={styles.stepHeading}>
          Step {step + 1} of {STEPS.length}: {STEPS[step]}
        </h2>
        {content[step]}
      </div>

      <div className={styles.footer}>
        <button type="button" className={ui.secondary} disabled={step === 0} onClick={() => setStep(step - 1)}>
          Back
        </button>
        <div className={ui.row}>
          {!last && (
            <button type="button" className={ui.quiet} onClick={() => setStep(step + 1)}>
              Skip this step
            </button>
          )}
          {last ? (
            <button type="button" className={ui.primary} onClick={() => void finish()}>
              Finish and go to Today
            </button>
          ) : (
            <button type="button" className={ui.primary} onClick={() => setStep(step + 1)}>
              Next
            </button>
          )}
        </div>
      </div>
      <p className={ui.hint}>Everything here can be changed later. {settings.firstName && `Saved as you go, ${settings.firstName}.`}</p>
    </section>
  )
}

function Welcome() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const [restoring, setRestoring] = useState(false)
  return (
    <div className={ui.form}>
      <p className={ui.text}>
        Staffroom brings your planning, timetable and resources together. It works offline, and your work stays on this
        device (plus your own backup folder). Let’s get you set up.
      </p>
      <label className={ui.field}>
        <span>Your first name</span>
        <input value={settings.firstName} autoComplete="given-name" onChange={(e) => void update({ firstName: e.target.value })} />
      </label>
      <label className={ui.field}>
        <span>Your role</span>
        <input
          value={settings.role}
          placeholder="For example: Teacher of Computing"
          onChange={(e) => void update({ role: e.target.value })}
        />
      </label>
      <div className={styles.restore}>
        <button type="button" className={ui.secondary} aria-expanded={restoring} onClick={() => setRestoring(!restoring)}>
          I’ve used Staffroom before: restore my backup
        </button>
        {restoring && <BackupPanel />}
      </div>
    </div>
  )
}

function Teach() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const [own, setOwn] = useState('')
  const subjects = settings.subjects
  const toggle = (s: string) =>
    void update({ subjects: subjects.includes(s) ? subjects.filter((x) => x !== s) : [...subjects, s] })
  const extra = subjects.filter((s) => !COMMON_SUBJECTS.includes(s))

  function addOwn(e: FormEvent) {
    e.preventDefault()
    const s = own.trim()
    if (s && !subjects.includes(s)) void update({ subjects: [...subjects, s] })
    setOwn('')
  }

  return (
    <div className={ui.form}>
      <label className={ui.field}>
        <span>Phase</span>
        <select value={settings.phase} onChange={(e) => void update({ phase: e.target.value as Phase })}>
          <option value="primary">Primary</option>
          <option value="secondary">Secondary</option>
          <option value="sixth-form">Sixth form or college</option>
          <option value="all-through">All-through</option>
          <option value="other">Other</option>
        </select>
      </label>
      <fieldset className={styles.fieldset}>
        <legend>Subjects you teach</legend>
        <div className={ui.row}>
          {[...COMMON_SUBJECTS, ...extra].map((s) => (
            <button key={s} type="button" className={ui.chip} aria-pressed={subjects.includes(s)} onClick={() => toggle(s)}>
              {subjects.includes(s) && '✓ '}
              {s}
            </button>
          ))}
        </div>
      </fieldset>
      <form className={ui.rowEnd} onSubmit={addOwn}>
        <label className={ui.field}>
          <span>Another subject or course</span>
          <input value={own} onChange={(e) => setOwn(e.target.value)} placeholder="For example: BTEC IT" />
        </label>
        <button type="submit" className={ui.secondary} disabled={!own.trim()}>
          Add
        </button>
      </form>
      <label className={ui.field}>
        <span>Usual lesson length (minutes)</span>
        <input
          type="number"
          min={20}
          max={180}
          step={5}
          value={settings.lessonLengthMinutes}
          onChange={(e) => void update({ lessonLengthMinutes: Number(e.target.value) || 60 })}
        />
      </label>
    </div>
  )
}

function Specs() {
  const specIds = useSettingsStore((s) => s.settings.specIds)
  const update = useSettingsStore((s) => s.update)
  const specs = useSpecStore((s) => s.specs)
  return (
    <div className={ui.form}>
      <p className={ui.muted}>
        Staffroom makes lessons and resources from your exam board specifications. It only ever uses spec points copied
        from the official documents, never made-up ones.
      </p>
      {specs.length > 0 ? (
        <fieldset className={styles.fieldset}>
          <legend>Tick the specifications you teach</legend>
          {specs.map((s) => (
            <label key={s.id} className={ui.check}>
              <input
                type="checkbox"
                checked={specIds.includes(s.id)}
                onChange={(e) => void update({ specIds: e.target.checked ? [...specIds, s.id] : specIds.filter((x) => x !== s.id) })}
              />
              {specLabel(s)}
            </label>
          ))}
        </fieldset>
      ) : (
        <p className={ui.text}>None added yet. You can add them now (it opens in a new tab) or skip this and add them later in Specifications.</p>
      )}
      <div className={ui.row}>
        <a className={ui.secondary} href="#/specs" target="_blank" rel="noreferrer">
          Add a specification<span className={ui.visuallyHidden}> (opens in a new tab)</span>
        </a>
      </div>
    </div>
  )
}

function Classes() {
  return (
    <div className={styles.stack}>
      <p className={ui.text}>Add your classes, then fill in your timetable. If you have it, import your school calendar so holidays and INSET days are blocked out.</p>
      <ClassesEditor />
      <WeekPatternSettings />
      <PeriodsEditor />
      <TimetableGrid />
      <CalendarImport />
    </div>
  )
}

function Looks() {
  const settings = useSettingsStore((s) => s.settings)
  const update = useSettingsStore((s) => s.update)
  const customThemes = useThemeStore((s) => s.customThemes)
  const extraFonts = useThemeStore((s) => s.extraFonts)
  const themes = allThemes(customThemes)
  return (
    <div className={ui.form}>
      <p className={ui.text}>Pick how Staffroom looks. You can make your own theme later in Themes.</p>
      <ThemeGallery
        themes={themes}
        selectedId={findTheme(settings.appThemeId, customThemes).id}
        extraFonts={extraFonts}
        onChoose={(t) => void update({ appThemeId: t.id })}
      />
      <label className={ui.field}>
        <span>Theme for slides and worksheets you make</span>
        <select
          value={findTheme(settings.defaultResourceThemeId, customThemes).id}
          onChange={(e) => void update({ defaultResourceThemeId: e.target.value })}
        >
          {themes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

function Connect() {
  const emailProvider = useSettingsStore((s) => s.settings.emailProvider)
  const update = useSettingsStore((s) => s.update)
  return (
    <div className={styles.stack}>
      <fieldset className={styles.fieldset}>
        <legend>Your email</legend>
        <div className={ui.row}>
          {(['outlook', 'gmail'] as const).map((p) => (
            <label key={p} className={ui.check}>
              <input type="radio" name="email" checked={emailProvider === p} onChange={() => void update({ emailProvider: p })} />
              {p === 'outlook' ? 'Outlook' : 'Gmail'}
            </label>
          ))}
        </div>
      </fieldset>
      <BackupPanel showRestore={false} />
      <AiPanel />
    </div>
  )
}
