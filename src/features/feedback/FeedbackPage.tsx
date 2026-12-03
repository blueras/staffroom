import { useState } from 'react'
import { AiDraftLabel } from '../../ai/AiDraftLabel'
import { hasUsableAi, useAiStore } from '../../ai/aiStore'
import { AiError } from '../../ai/generate'
import { go, useHashParams } from '../../app/useHashRoute'
import type { MadeContent } from '../../data/content'
import type { Resource } from '../../data/types'
import { ExportButtons } from '../../export/ExportButtons'
import { SheetView, SlideView, Themed } from '../../ui/ContentViews'
import { PageHeading } from '../../ui/Heading'
import ui from '../../ui/controls.module.css'
import { useLibraryStore } from '../library/libraryStore'
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'
import { resourceTheme, useThemeStore } from '../themes/themeStore'
import { buildFeedback, draftFeedbackWithAi, lines, type FeedbackInput, type Misconception } from './feedback'
import styles from './Feedback.module.css'

export function FeedbackPage() {
  const params = useHashParams()
  const editId = params.get('id')
  const existing = useLibraryStore((s) => s.resources.find((r) => r.id === editId))
  if (editId && !existing) return <p role="status">Loading…</p>
  return <FeedbackEditor key={existing?.id ?? 'new'} existing={existing} prefill={editId ? undefined : params} />
}

function FeedbackEditor({ existing, prefill }: { existing?: Resource; prefill?: URLSearchParams }) {
  const saved = existing ? ((existing.content as MadeContent).input as FeedbackInput & { classId?: string }) : undefined

  const classes = usePlannerStore((s) => s.classes)
  const defaultTheme = useSettingsStore((s) => s.settings.defaultResourceThemeId)
  const { customThemes, extraFonts } = useThemeStore()
  const providers = useAiStore((s) => s.providers)
  const saveMade = useLibraryStore((s) => s.saveMade)

  const [classId, setClassId] = useState(existing?.classIds[0] ?? prefill?.get('classId') ?? '')
  const [assessment, setAssessment] = useState(saved?.assessment ?? prefill?.get('assessment') ?? '')
  const [topic, setTopic] = useState(saved?.topic ?? prefill?.get('topic') ?? '')
  const [strengths, setStrengths] = useState(saved?.strengths.join('\n') ?? '')
  // From an assessment analysis: start with the weakest spec points, for the teacher to turn into mistakes.
  const gaps = prefill?.get('gaps')?.split('|').filter(Boolean) ?? []
  const [ms, setMs] = useState<Misconception[]>(
    saved?.misconceptions ?? (gaps.length ? gaps.map((g) => ({ mistake: `Weak area: ${g}`, correction: '' })) : [{ mistake: '', correction: '' }]),
  )
  const [modelQuestion, setModelQuestion] = useState(saved?.modelQuestion ?? '')
  const [modelAnswer, setModelAnswer] = useState(saved?.modelAnswer ?? '')
  const [fixIt, setFixIt] = useState(saved?.fixIt.join('\n') ?? '')
  const [ai, setAi] = useState<{ provider: string; approved: boolean } | null>(existing?.aiDraft ? { provider: '', approved: false } : null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [savedId, setSavedId] = useState<string | null>(existing?.id ?? null)

  const cls = classes.find((c) => c.id === classId)
  const theme = resourceTheme(existing?.themeId, cls?.resourceThemeId, defaultTheme, customThemes)
  const input: FeedbackInput = {
    classCode: cls?.code,
    assessment: assessment.trim(),
    topic: topic.trim(),
    strengths: lines(strengths),
    misconceptions: ms.map((m) => ({ mistake: m.mistake.trim(), correction: m.correction.trim() })),
    modelQuestion: modelQuestion.trim(),
    modelAnswer: modelAnswer.trim(),
    fixIt: lines(fixIt),
  }
  // Cheap to build, so it's simply rebuilt as you type: the preview is always up to date.
  const content = buildFeedback(input)

  // Simple guard: class codes or the word "pupil" plus a capitalised word often means a name slipped in.
  const allText = [strengths, fixIt, ...ms.flatMap((m) => [m.mistake, m.correction])].join('\n')
  const codeInText = classes.some((c) => new RegExp(`(?<![\\w])${c.code}(?![\\w])`, 'i').test(allText))

  const setM = (i: number, changes: Partial<Misconception>) => setMs(ms.map((m, j) => (j === i ? { ...m, ...changes } : m)))

  async function draft() {
    setBusy(true)
    setMessage(null)
    try {
      const r = await draftFeedbackWithAi(input)
      const v = r.value
      // Fill gaps only: anything the teacher typed is kept.
      setMs(
        ms.map((m) => {
          const match = v.misconceptions.find((x) => x.mistake.trim().toLowerCase() === m.mistake.trim().toLowerCase()) ?? v.misconceptions[ms.indexOf(m)]
          return m.correction.trim() || !match ? m : { ...m, correction: match.correction }
        }),
      )
      if (!modelQuestion.trim()) setModelQuestion(v.modelQuestion)
      if (!modelAnswer.trim()) setModelAnswer(v.modelAnswer)
      if (!fixIt.trim()) setFixIt(v.fixIt.join('\n'))
      setAi({ provider: r.provider, approved: false })
    } catch (e) {
      setMessage({ ok: false, text: `! ${e instanceof AiError ? e.message : 'The AI didn’t answer. You can still write it yourself.'}` })
    } finally {
      setBusy(false)
    }
  }

  async function save(thenPresent = false) {
    const r = await saveMade({
      id: savedId ?? undefined,
      type: 'feedback',
      title: content.sheet!.title,
      tags: ['feedback'],
      classIds: classId ? [classId] : [],
      topic: input.topic,
      specPointIds: [],
      themeId: existing?.themeId ?? '',
      content: { ...content, input },
      aiDraft: Boolean(ai && !ai.approved),
      imageCredits: [],
    })
    setSavedId(r.id)
    setMessage({ ok: true, text: '✓ Saved to your Library.' })
    if (thenPresent) go('present', { id: r.id })
  }

  return (
    <section aria-labelledby="feedback-heading" className={styles.page}>
      <PageHeading>
        <span id="feedback-heading">Whole-class feedback</span>
      </PageHeading>
      <p className={ui.issue}>! About the whole class only. Never type pupils’ names.</p>

      <div className={styles.layout}>
        <div className={ui.card}>
          <div className={styles.row3}>
            <label className={ui.field}>
              <span>Class</span>
              <select value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">No class</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                  </option>
                ))}
              </select>
            </label>
            <label className={ui.field}>
              <span>Assessment</span>
              <input value={assessment} onChange={(e) => setAssessment(e.target.value)} placeholder="For example: Mock paper 1" />
            </label>
            <label className={ui.field}>
              <span>Topic</span>
              <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="For example: Networks" />
            </label>
          </div>
          <label className={ui.field}>
            <span>What went well</span>
            <span className={ui.hint}>Short points, one per line.</span>
            <textarea rows={4} value={strengths} onChange={(e) => setStrengths(e.target.value)} />
          </label>

          <fieldset className={ui.plainFieldset}>
            <legend className={ui.subheading}>Common mistakes and corrections</legend>
            {ms.map((m, i) => (
              <div key={i} className={styles.mistake}>
                <label className={ui.field}>
                  <span>Mistake {i + 1}</span>
                  <input value={m.mistake} onChange={(e) => setM(i, { mistake: e.target.value })} placeholder="What lots of pupils got wrong" />
                </label>
                <label className={ui.field}>
                  <span>Correction</span>
                  <input value={m.correction} onChange={(e) => setM(i, { correction: e.target.value })} placeholder="What’s right, and why" />
                </label>
                <button type="button" className={ui.quiet} aria-label={`Remove mistake ${i + 1}`} onClick={() => setMs(ms.filter((_, j) => j !== i))}>
                  Remove
                </button>
              </div>
            ))}
            <div className={ui.row}>
              <button type="button" className={ui.secondary} onClick={() => setMs([...ms, { mistake: '', correction: '' }])}>
                + Add a mistake
              </button>
            </div>
          </fieldset>

          <label className={ui.field}>
            <span>Model answer: the question</span>
            <input value={modelQuestion} onChange={(e) => setModelQuestion(e.target.value)} />
          </label>
          <label className={ui.field}>
            <span>Model answer</span>
            <textarea rows={4} value={modelAnswer} onChange={(e) => setModelAnswer(e.target.value)} />
          </label>
          <label className={ui.field}>
            <span>“Fix it” tasks (2–3)</span>
            <span className={ui.hint}>One per line. Leave empty and Staffroom suggests some from the mistakes.</span>
            <textarea rows={3} value={fixIt} onChange={(e) => setFixIt(e.target.value)} />
          </label>

          {codeInText && <p className={ui.issue}>! A class code appears in your notes. Feedback slides are shown to pupils: check it’s meant to be there.</p>}

          <div className={ui.row}>
            {hasUsableAi(providers) ? (
              <button type="button" className={ui.secondary} disabled={busy || !input.topic || !input.misconceptions.some((m) => m.mistake)} onClick={() => void draft()}>
                {busy ? 'Asking AI…' : 'Fill gaps with AI'}
              </button>
            ) : (
              <span className={ui.hint}>Fill gaps with AI: needs internet and an AI key (Settings → AI helpers).</span>
            )}
          </div>
          {ai && !ai.approved && <AiDraftLabel provider={ai.provider || undefined} onApprove={() => setAi({ ...ai, approved: true })} />}
          {message && <p className={message.ok ? ui.ok : ui.issue}>{message.text}</p>}
        </div>

        <div className={ui.card}>
          <h2 className={ui.cardHeading}>Preview</h2>
          <Themed theme={theme} extraFonts={extraFonts} className={styles.preview}>
            <SheetView sheet={content.sheet!} />
            <details>
              <summary className={styles.summary}>Slides ({content.slides!.length})</summary>
              <div className={styles.slides}>
                {content.slides!.map((s, i) => (
                  <SlideView key={i} slide={s} number={i + 1} revealed />
                ))}
              </div>
            </details>
          </Themed>
          <ExportButtons title={content.sheet!.title} theme={theme} slides={content.slides} sheet={content.sheet} />
          <div className={ui.row}>
            <button type="button" className={ui.primary} onClick={() => void save()}>
              {savedId ? 'Save changes' : 'Save to Library'}
            </button>
            <button type="button" className={ui.secondary} onClick={() => void save(true)}>
              Save and present
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
