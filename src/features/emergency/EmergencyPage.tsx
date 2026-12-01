import { useMemo, useState, type FormEvent } from 'react'
import { AiDraftLabel } from '../../ai/AiDraftLabel'
import { hasUsableAi, useAiStore } from '../../ai/aiStore'
import { AiError } from '../../ai/generate'
import { go, useHashParams } from '../../app/useHashRoute'
import type { MadeContent } from '../../data/content'
import { ExportButtons } from '../../export/ExportButtons'
import { SheetView, SlideView, Themed } from '../../ui/ContentViews'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { useLibraryStore } from '../library/libraryStore'
import { minutesOf, today } from '../planner/dates'
import { usePlannerStore } from '../planner/plannerStore'
import { daySchedule } from '../planner/schedule'
import { useSettingsStore } from '../settings/settingsStore'
import { resourceTheme, useThemeStore } from '../themes/themeStore'
import { improveWithAi } from './ai'
import { buildEmergencyLesson, type AiExtras } from './plan'
import styles from './Emergency.module.css'

/** The lesson happening now, or the next one today. */
function useCurrentLesson() {
  const settings = useSettingsStore((s) => s.settings)
  const planner = usePlannerStore()
  return useMemo(() => {
    const now = new Date()
    const mins = now.getHours() * 60 + now.getMinutes()
    const items = daySchedule(today(), settings, planner).items.filter((i) => i.slot.type === 'lesson')
    return items.find((i) => minutesOf(i.period.end) > mins) ?? null
  }, [settings, planner])
}

export function EmergencyPage() {
  const params = useHashParams()
  const settings = useSettingsStore((s) => s.settings)
  const { classes, lessons, saveLesson } = usePlannerStore()
  const providers = useAiStore((s) => s.providers)
  const { customThemes, extraFonts } = useThemeStore()
  const saveMade = useLibraryStore((s) => s.saveMade)
  const current = useCurrentLesson()

  const linkDate = params.get('date') ?? undefined
  const linkPeriod = params.get('period') ? Number(params.get('period')) : undefined
  const [classId, setClassId] = useState(params.get('classId') ?? current?.schoolClass?.id ?? '')
  const [topic, setTopic] = useState(params.get('topic') ?? current?.lesson?.title ?? '')
  const [keywords, setKeywords] = useState('')
  const [minutes, setMinutes] = useState(settings.lessonLengthMinutes)
  const [variant, setVariant] = useState(0)
  const [ai, setAi] = useState<{ extras: AiExtras; provider: string; approved: boolean } | null>(null)
  const [made, setMade] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)

  const cls = classes.find((c) => c.id === classId)
  const theme = resourceTheme(undefined, cls?.resourceThemeId, settings.defaultResourceThemeId, customThemes)
  const kwList = keywords.split(',').map((k) => k.trim()).filter(Boolean)

  // Fill in from the timetable once it has loaded (unless the user has already chosen).
  const [prefilled, setPrefilled] = useState(Boolean(classId || topic))
  if (!prefilled && current) {
    setPrefilled(true)
    setClassId(current.schoolClass?.id ?? '')
    setTopic(current.lesson?.title ?? '')
  }

  // The plan is rebuilt instantly from the choices: no internet needed.
  const plan: MadeContent | null = useMemo(
    () => (made ? buildEmergencyLesson({ topic, keywords: kwList, minutes, className: cls?.code, variant, ai: ai?.extras }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [made, topic, keywords, minutes, cls?.code, variant, ai],
  )

  function make(e: FormEvent) {
    e.preventDefault()
    setMade(true)
    setMessage(null)
  }

  async function improve() {
    setBusy(true)
    setMessage(null)
    try {
      const r = await improveWithAi(topic, kwList, minutes)
      setAi({ extras: r.value, provider: r.provider, approved: false })
    } catch (e) {
      setMessage({ ok: false, text: `! ${e instanceof AiError ? e.message : 'The AI didn’t answer. Your plan still works without it.'}` })
    } finally {
      setBusy(false)
    }
  }

  async function save(thenPresent = false) {
    if (!plan) return
    const r = await saveMade({
      id: savedId ?? undefined,
      type: 'emergency',
      title: plan.sheet!.title,
      tags: ['emergency'],
      classIds: classId ? [classId] : [],
      topic,
      specPointIds: [],
      themeId: '',
      content: plan,
      aiDraft: Boolean(ai && !ai.approved),
      imageCredits: [],
    })
    setSavedId(r.id)
    // Opened from the planner or wrap-up for a particular lesson: link it and mark it ready.
    if (linkDate && linkPeriod && classId) {
      const existing = lessons.find((l) => l.date === linkDate && l.period === linkPeriod)
      await saveLesson({
        id: existing?.id,
        classId,
        date: linkDate,
        period: linkPeriod,
        title: existing?.title || topic || 'Emergency lesson',
        specPointIds: existing?.specPointIds ?? [],
        resourceIds: [...new Set([...(existing?.resourceIds ?? []), r.id])],
        status: 'ready',
        nextTimeNote: existing?.nextTimeNote,
      })
    }
    setMessage({ ok: true, text: `✓ Saved to your Library${linkDate ? ' and linked to the lesson' : ''}.` })
    if (thenPresent) go('present', { id: r.id })
  }

  return (
    <section aria-labelledby="emergency-heading" className={styles.page}>
      <PageHeading>
        <span id="emergency-heading">Emergency lesson</span>
      </PageHeading>
      <p className={ui.muted}>A no-tech lesson plan in seconds: paper and pens only. Works with no internet.</p>

      <form className={ui.card} onSubmit={make}>
        <div className={styles.inputs}>
          <label className={ui.field}>
            <span>Class</span>
            <select value={classId} onChange={(e) => {
                setPrefilled(true)
                setClassId(e.target.value)
              }}>
              <option value="">No class</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </select>
          </label>
          <label className={ui.field}>
            <span>Topic</span>
            <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="For example: Binary numbers" required />
          </label>
          <label className={ui.field}>
            <span>Lesson length (minutes)</span>
            <input type="number" min={30} max={120} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value) || 60)} />
          </label>
        </div>
        <label className={ui.field}>
          <span>Key words (optional, but they make it much better)</span>
          <span className={ui.hint}>Separate with commas, e.g. bit, byte, denary, binary</span>
          <input value={keywords} onChange={(e) => setKeywords(e.target.value)} />
        </label>
        <div className={ui.row}>
          <button type="submit" className={ui.primary}>
            Make the plan
          </button>
        </div>
      </form>

      {plan && (
        <div className={ui.card}>
          <div className={ui.row}>
            <button type="button" className={ui.secondary} onClick={() => setVariant((v) => v + 1)}>
              Try different activities
            </button>
            {hasUsableAi(providers) ? (
              <button type="button" className={ui.secondary} disabled={busy || !topic.trim()} onClick={() => void improve()}>
                {busy ? 'Asking AI…' : 'Improve with AI'}
              </button>
            ) : (
              <span className={ui.hint}>Improve with AI: needs internet and an AI key (Settings → AI helpers).</span>
            )}
          </div>
          {ai && !ai.approved && <AiDraftLabel provider={ai.provider} onApprove={() => setAi({ ...ai, approved: true })} />}
          {message && <p className={message.ok ? ui.ok : ui.issue}>{message.text}</p>}

          <Themed theme={theme} extraFonts={extraFonts} className={styles.preview}>
            <SheetView sheet={plan.sheet!} />
            <details>
              <summary className={styles.summary}>Board slides ({plan.slides!.length})</summary>
              <div className={styles.slides}>
                {plan.slides!.map((s, i) => (
                  <SlideView key={i} slide={s} number={i + 1} />
                ))}
              </div>
            </details>
          </Themed>

          <ExportButtons title={plan.sheet!.title} theme={theme} slides={plan.slides} sheet={plan.sheet} />
          <div className={ui.row}>
            <button type="button" className={ui.primary} onClick={() => void save()}>
              {savedId ? 'Save changes' : linkDate ? 'Save and link to the lesson' : 'Save to Library'}
            </button>
            <button type="button" className={ui.secondary} onClick={() => void save(true)}>
              Save and present
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
