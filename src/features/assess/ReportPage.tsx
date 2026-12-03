import { useState } from 'react'
import { go, useHashParams } from '../../app/useHashRoute'
import { ExportButtons } from '../../export/ExportButtons'
import { SheetView, SlideView, Themed } from '../../ui/ContentViews'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { formatShortDay } from '../../ui/dates'
import { useLibraryStore } from '../library/libraryStore'
import { parseISODate } from '../planner/dates'
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'
import { useSpecStore } from '../specs/specStore'
import { findTheme, useThemeStore } from '../themes/themeStore'
import { analyse, band, BAND_LABEL } from './analysis'
import { useAssessStore } from './assessStore'
import { buildReport } from './report'
import styles from './Assess.module.css'

/** A class-level summary for a department meeting or a request from a senior leader. */
export function ReportPage() {
  const params = useHashParams()
  const loaded = useAssessStore((s) => s.loaded)
  if (!loaded) return <p role="status">Loading…</p>
  return <ReportBuilder key={params.toString()} classFilter={params.get('classId') ?? ''} />
}

function ReportBuilder({ classFilter }: { classFilter: string }) {
  const { assessments, results } = useAssessStore()
  const classes = usePlannerStore((s) => s.classes)
  const specs = useSpecStore((s) => s.specs)
  const defaultTheme = useSettingsStore((s) => s.settings.defaultResourceThemeId)
  const { customThemes, extraFonts } = useThemeStore()
  const saveMade = useLibraryStore((s) => s.saveMade)

  // Default: each class's latest result (or just the chosen class's).
  const latest = classes
    .map((c) => results.filter((r) => r.classId === c.id).sort((a, b) => b.date.localeCompare(a.date))[0])
    .filter((r) => r && (!classFilter || r.classId === classFilter))
    .map((r) => r!.id)
  const [chosen, setChosen] = useState<string[]>(latest)
  const [title, setTitle] = useState('Assessment summary')
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)
  const theme = findTheme(defaultTheme, customThemes)

  const sorted = [...results].sort((a, b) => b.date.localeCompare(a.date))
  const picked = results.filter((r) => chosen.includes(r.id))
  const content = picked.length ? buildReport({ title, results: picked, assessments, allResults: results, classes, specs, note }) : null

  if (!results.length) {
    return (
      <section className={styles.page}>
        <PageHeading>
          <span>Meeting report</span>
        </PageHeading>
        <p className={ui.muted}>No class results yet. Add a test and some class results in Assessments first.</p>
        <button type="button" className={ui.primary} onClick={() => go('assess')}>
          Go to Assessments
        </button>
      </section>
    )
  }

  return (
    <section className={styles.page} aria-labelledby="report-heading">
      <PageHeading>
        <span id="report-heading">Meeting report</span>
      </PageHeading>
      <p className={ui.muted}>A tidy, class-level summary for a department meeting or when someone asks for your data. No individual pupils, ever.</p>

      <div className={ui.card}>
        <label className={ui.field}>
          <span>Report title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <fieldset className={ui.plainFieldset}>
          <legend className={ui.subheading}>Which results?</legend>
          <ul className={ui.plainList}>
            {sorted.map((r) => {
              const a = assessments.find((x) => x.id === r.assessmentId)
              if (!a) return null
              const pct = analyse(a, r).overall
              return (
                <li key={r.id}>
                  <label className={ui.check}>
                    <input type="checkbox" checked={chosen.includes(r.id)} onChange={(e) => setChosen(e.target.checked ? [...chosen, r.id] : chosen.filter((x) => x !== r.id))} />
                    <span>
                      <strong>{classes.find((c) => c.id === r.classId)?.code ?? 'Class'}</strong> · {a.title} · {formatShortDay(parseISODate(r.date))} · {Math.round(pct)}% {BAND_LABEL[band(pct)]}
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        </fieldset>
        <label className={ui.field}>
          <span>Actions or context to add (optional)</span>
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Reteaching 1.2 next half term; extra retrieval starters planned" />
        </label>
      </div>

      {content && (
        <div className={ui.card}>
          <h2 className={ui.cardHeading}>Preview</h2>
          <Themed theme={theme} extraFonts={extraFonts} className={styles.preview}>
            <div className={styles.previewSlides}>
              {content.slides!.map((s, i) => (
                <SlideView key={i} slide={s} number={i + 1} />
              ))}
            </div>
            <SheetView sheet={content.sheet!} />
          </Themed>
          <ExportButtons title={title} theme={theme} slides={content.slides} sheet={content.sheet} />
          <div className={ui.row}>
            <button
              type="button"
              className={ui.secondary}
              onClick={() =>
                void saveMade({
                  type: 'other',
                  title,
                  tags: ['report', 'data'],
                  classIds: [...new Set(picked.map((r) => r.classId))],
                  topic: 'Assessment data',
                  specPointIds: [],
                  themeId: '',
                  content,
                  aiDraft: false,
                  imageCredits: [],
                }).then(() => setSaved(true))
              }
            >
              Save to Library
            </button>
            {saved && <span className={ui.ok}>✓ Saved</span>}
          </div>
        </div>
      )}
    </section>
  )
}
