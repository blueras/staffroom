import { useState } from 'react'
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
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'
import { specLabel, useSpecStore, withChildren } from '../specs/specStore'
import { resourceTheme, useThemeStore } from '../themes/themeStore'
import { KINDS, LEVELS, makeWithAi, outline, specPointId, toContent, type Level, type MakeKind, type MakeRequest } from './make'
import styles from './Create.module.css'

export function CreatePage() {
  const params = useHashParams()
  const specsLoaded = useSpecStore((s) => s.loaded)
  if (!specsLoaded) return <p role="status">Loading…</p>
  return <CreateForm key={params.toString()} params={params} />
}

function CreateForm({ params }: { params: URLSearchParams }) {
  const specs = useSpecStore((s) => s.specs)
  const { classes, lessons, saveLesson } = usePlannerStore()
  const settings = useSettingsStore((s) => s.settings)
  const providers = useAiStore((s) => s.providers)
  const { customThemes, extraFonts } = useThemeStore()
  const saveMade = useLibraryStore((s) => s.saveMade)

  const linkDate = params.get('date') ?? undefined
  const linkPeriod = params.get('period') ? Number(params.get('period')) : undefined
  const [classId, setClassId] = useState(params.get('classId') ?? '')
  const cls = classes.find((c) => c.id === classId)
  const [specId, setSpecId] = useState(params.get('spec') ?? cls?.specId ?? specs[0]?.id ?? '')
  const spec = specs.find((s) => s.id === specId)
  const [chosen, setChosen] = useState<string[]>(params.get('points')?.split(',').filter(Boolean) ?? [])
  const [find, setFind] = useState('')
  const [kind, setKind] = useState<MakeKind>((params.get('kind') as MakeKind) || 'lesson')
  const [level, setLevel] = useState<Level>('standard')
  const [minutes, setMinutes] = useState(settings.lessonLengthMinutes)
  const [questionCount, setQuestionCount] = useState(10)
  const [focus, setFocus] = useState('')
  const [variation, setVariation] = useState(0)
  const [result, setResult] = useState<{ content: MadeContent; ai?: string; approved: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)

  const theme = resourceTheme(undefined, cls?.resourceThemeId, settings.defaultResourceThemeId, customThemes)
  const points = spec ? withChildren(spec, chosen) : []
  const words = find.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = spec ? spec.points.filter((p) => words.every((w) => `${p.ref} ${p.title}`.toLowerCase().includes(w))) : []

  const request = (v: number): MakeRequest | null =>
    spec && points.length ? { kind, level, spec, points, minutes, questionCount, focus: focus.trim(), variation: v } : null

  async function create(useAi: boolean, v = variation) {
    const r = request(v)
    if (!r) return
    setMessage(null)
    setSavedId(null)
    if (!useAi) {
      setResult({ content: outline(r), approved: true })
      return
    }
    setBusy(true)
    try {
      const d = await makeWithAi(r)
      setResult({ content: toContent(d.value, r), ai: d.provider, approved: false })
    } catch (e) {
      setMessage({ ok: false, text: `! ${e instanceof AiError ? e.message : 'The AI didn’t answer.'} You can make an outline without AI instead.` })
    } finally {
      setBusy(false)
    }
  }

  async function save(thenPresent = false) {
    if (!result || !spec) return
    const title = result.content.sheet?.title ?? result.content.slides?.[0]?.title ?? 'Resource'
    const r = await saveMade({
      id: savedId ?? undefined,
      type: KINDS.find((k) => k.id === kind)!.type,
      title,
      tags: [KINDS.find((k) => k.id === kind)!.label.toLowerCase(), ...(level !== 'standard' ? [level === 'easy' ? 'easy language' : 'stretch'] : [])],
      classIds: classId ? [classId] : [],
      topic: points[0]?.title ?? '',
      specPointIds: points.map((p) => specPointId(spec.id, p.ref)),
      themeId: '',
      content: result.content,
      aiDraft: Boolean(result.ai && !result.approved),
      imageCredits: [],
    })
    setSavedId(r.id)
    if (linkDate && linkPeriod && classId) {
      const existing = lessons.find((l) => l.date === linkDate && l.period === linkPeriod)
      await saveLesson({
        id: existing?.id,
        classId,
        date: linkDate,
        period: linkPeriod,
        title: existing?.title || title,
        specPointIds: [...new Set([...(existing?.specPointIds ?? []), ...r.specPointIds])],
        resourceIds: [...new Set([...(existing?.resourceIds ?? []), r.id])],
        status: existing?.status === 'taught' ? 'taught' : 'ready',
        nextTimeNote: existing?.nextTimeNote,
      })
    }
    setMessage({ ok: true, text: `✓ Saved to your Library${linkDate ? ' and linked to the lesson' : ''}.` })
    if (thenPresent) go('present', { id: r.id })
  }

  const toggle = (ref: string) => setChosen(chosen.includes(ref) ? chosen.filter((x) => x !== ref) : [...chosen, ref])
  const showsQuestions = kind === 'quiz' || kind === 'homework'
  const aiReady = hasUsableAi(providers)

  if (!specs.length) {
    return (
      <section className={styles.page} aria-labelledby="create-heading">
        <PageHeading>
          <span id="create-heading">Create from a specification</span>
        </PageHeading>
        <p className={ui.issue}>! Add a specification first. Staffroom only uses spec points from official documents, so it needs yours.</p>
        <a className={ui.primary} href="#/specs">
          Add a specification
        </a>
      </section>
    )
  }

  return (
    <section className={styles.page} aria-labelledby="create-heading">
      <PageHeading>
        <span id="create-heading">Create from a specification</span>
      </PageHeading>
      <div className={ui.row}>
        <a className={ui.quiet} href={`#/curriculum?spec=${encodeURIComponent(specId)}${classId ? `&classId=${classId}` : ''}`}>
          ‹ Back to Curriculum
        </a>
      </div>

      <div className={ui.card}>
        <div className={styles.row}>
          <label className={ui.field}>
            <span>Class (optional)</span>
            <select
              value={classId}
              onChange={(e) => {
                setClassId(e.target.value)
                const c = classes.find((x) => x.id === e.target.value)
                if (c?.specId && c.specId !== specId) {
                  setSpecId(c.specId)
                  setChosen([])
                }
              }}
            >
              <option value="">No class</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
            </select>
          </label>
          <label className={ui.field}>
            <span>Specification</span>
            <select value={specId} onChange={(e) => {
              setSpecId(e.target.value)
              setChosen([])
            }}>
              {specs.map((s) => (
                <option key={s.id} value={s.id}>
                  {specLabel(s)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {spec && (
          <fieldset className={ui.plainFieldset}>
            <legend className={ui.subheading}>Which spec points? ({points.length} chosen)</legend>
            <label className={ui.field}>
              <span className={ui.visuallyHidden}>Search spec points</span>
              <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search by number or words" />
            </label>
            <ul className={styles.points}>
              {shown.map((p) => {
                const included = chosen.includes(p.ref) || points.some((x) => x.ref === p.ref)
                return (
                  <li key={p.ref} style={{ paddingLeft: `${Math.min(4, p.ref.split(/[.(]/).length - 1) * 16}px` }}>
                    <label className={ui.check}>
                      <input type="checkbox" checked={included} disabled={included && !chosen.includes(p.ref)} onChange={() => toggle(p.ref)} />
                      <span>
                        <strong>{p.ref}</strong> {p.title}
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
            <p className={ui.hint}>Ticking a heading includes everything under it.</p>
          </fieldset>
        )}

        <fieldset className={ui.plainFieldset}>
          <legend className={ui.subheading}>What would you like to make?</legend>
          <div className={styles.kinds}>
            {KINDS.map((k) => (
              <button key={k.id} type="button" className={styles.kind} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>
                <strong>{k.label}</strong>
                <span>{k.hint}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className={styles.row}>
          <label className={ui.field}>
            <span>Level</span>
            <select value={level} onChange={(e) => setLevel(e.target.value as Level)}>
              {LEVELS.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          {kind === 'lesson' && (
            <label className={ui.field}>
              <span>Lesson length (minutes)</span>
              <input type="number" min={20} max={180} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value) || 60)} />
            </label>
          )}
          {showsQuestions && (
            <label className={ui.field}>
              <span>Number of questions</span>
              <input type="number" min={3} max={30} value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value) || 10)} />
            </label>
          )}
        </div>
        <label className={ui.field}>
          <span>Anything to focus on? (optional)</span>
          <span className={ui.hint}>About the subject only, e.g. “lots of worked examples” or “link to real-world uses”. No pupil details.</span>
          <input value={focus} onChange={(e) => setFocus(e.target.value)} maxLength={200} />
        </label>

        <div className={ui.row}>
          {aiReady ? (
            <button type="button" className={ui.primary} disabled={busy || !points.length} onClick={() => void create(true)}>
              {busy ? 'Making it…' : 'Create with AI'}
            </button>
          ) : (
            <span className={ui.hint}>Create with AI: needs internet and an AI key (Settings → AI helpers).</span>
          )}
          <button type="button" className={ui.secondary} disabled={busy || !points.length} onClick={() => void create(false)}>
            Make an outline (no AI)
          </button>
        </div>
        {!points.length && <p className={ui.hint}>Tick at least one spec point.</p>}
        {message && <p role="status" className={message.ok ? ui.ok : ui.issue}>{message.text}</p>}
      </div>

      {result && (
        <div className={ui.card}>
          {result.ai && !result.approved && <AiDraftLabel provider={result.ai} onApprove={() => setResult({ ...result, approved: true })} />}
          {!result.ai && <p className={ui.hint}>Outline from the specification’s own wording: add your explanations and examples.</p>}
          <div className={ui.row}>
            {result.ai && (
              <button type="button" className={ui.secondary} disabled={busy} onClick={() => {
                setVariation(variation + 1)
                void create(true, variation + 1)
              }}>
                Make another version
              </button>
            )}
          </div>
          <Themed theme={theme} extraFonts={extraFonts} className={styles.preview}>
            {result.content.slides && (
              <div className={styles.slides}>
                {result.content.slides.map((s, i) => (
                  <SlideView key={i} slide={s} number={i + 1} revealed />
                ))}
              </div>
            )}
            {result.content.sheet && <SheetView sheet={result.content.sheet} />}
          </Themed>
          <ExportButtons title={result.content.sheet?.title ?? 'Resource'} theme={theme} slides={result.content.slides} sheet={result.content.sheet} />
          <div className={ui.row}>
            <button type="button" className={ui.primary} onClick={() => void save()}>
              {savedId ? 'Save changes' : linkDate ? 'Save and link to the lesson' : 'Save to Library'}
            </button>
            {result.content.slides && (
              <button type="button" className={ui.secondary} onClick={() => void save(true)}>
                Save and present
              </button>
            )}
          </div>
          <p className={ui.hint}>To edit the text, download the Word or PowerPoint file. Saved copies keep their spec points for searching.</p>
        </div>
      )}
    </section>
  )
}
