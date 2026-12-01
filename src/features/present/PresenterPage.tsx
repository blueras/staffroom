import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { go, useHashParams } from '../../app/useHashRoute'
import { getMeta, setMeta } from '../../data/meta'
import { enterFullscreen, exitFullscreen, openBoardWindow } from '../../platform/displays'
import { SlideView, Themed } from '../../ui/ContentViews'
import ui from '../../ui/controls.module.css'
import { useLibraryStore } from '../library/libraryStore'
import { usePlannerStore } from '../planner/plannerStore'
import { useSettingsStore } from '../settings/settingsStore'
import { resourceTheme, useThemeStore } from '../themes/themeStore'
import { boardState, formatClock, openChannel, randomTeams, slidesFor, timerRemaining, type BoardTool } from './board'
import { BoardSurface } from './BoardSurface'
import { useClock } from './useClock'
import styles from './Presenter.module.css'

const TIMER_PRESETS = [1, 2, 3, 5, 10]

export function PresenterPage() {
  const id = useHashParams().get('id')
  const resource = useLibraryStore((s) => s.resources.find((r) => r.id === id))
  const classes = usePlannerStore((s) => s.classes)
  const defaultTheme = useSettingsStore((s) => s.settings.defaultResourceThemeId)
  const customThemes = useThemeStore((s) => s.customThemes)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [tool, setTool] = useState<BoardTool | null>(null)
  const [single, setSingle] = useState(false)
  const [toolbar, setToolbar] = useState(true)
  const [message, setMessage] = useState('')
  const [showTip, setShowTip] = useState(false)
  const [pupils, setPupils] = useState(30)
  const [teamCount, setTeamCount] = useState(6)
  const [started] = useState(() => Date.now())
  const now = useClock(1000)
  const channel = useRef<ReturnType<typeof openChannel> | null>(null)

  const slides = useMemo(() => (resource ? slidesFor(resource) : []), [resource])
  const classTheme = classes.find((c) => resource?.classIds.includes(c.id))?.resourceThemeId
  const theme = resourceTheme(resource?.themeId, classTheme, defaultTheme, customThemes)
  const state = useMemo(
    () => boardState({ title: resource?.title ?? '', theme, slides, index, revealed, tool }),
    [resource?.title, theme, slides, index, revealed, tool],
  )

  // Keep the pupil window in step.
  const stateRef = useRef(state)
  useEffect(() => {
    channel.current = openChannel((m) => {
      if (m.type === 'hello') channel.current?.send({ type: 'state', state: stateRef.current })
    })
    return () => {
      channel.current?.send({ type: 'closed' })
      channel.current?.close()
    }
  }, [])
  useEffect(() => {
    stateRef.current = state
    channel.current?.send({ type: 'state', state })
  }, [state])

  useEffect(() => {
    void getMeta<boolean>('dndTipShown').then((seen) => setShowTip(!seen))
  }, [])

  const move = useCallback(
    (by: number) => {
      setIndex((i) => Math.min(slides.length - 1, Math.max(0, i + by)))
      setRevealed(false)
      setTool(null)
    },
    [slides.length],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input, select, textarea')) return
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) {
        e.preventDefault()
        move(1)
      } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
        e.preventDefault()
        move(-1)
      } else if (e.key.toLowerCase() === 'r') setRevealed((r) => !r)
      else if (e.key.toLowerCase() === 'b') setTool((t) => (t?.kind === 'blank' ? null : { kind: 'blank' }))
      else if (e.key === 'Escape' && single) void leaveSingle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  async function openPupilView() {
    const url = `${window.location.pathname}#/board`
    const r = await openBoardWindow(url)
    setMessage(
      r.placed === 'second-screen'
        ? '✓ Pupil view opened on the other screen. Click it once to fill the screen.'
        : r.placed === 'window'
          ? '✓ Pupil view opened. Drag it onto the board, click it, then press F11 if it doesn’t fill the screen.'
          : '! Your browser blocked the pupil window. Allow pop-ups for Staffroom, then try again.',
    )
  }

  async function presentHere() {
    setSingle(true)
    await enterFullscreen()
  }
  async function leaveSingle() {
    setSingle(false)
    await exitFullscreen()
  }

  const timer = tool?.kind === 'timer' ? tool : null
  const startTimer = (mins: number) => setTool({ kind: 'timer', endsAt: Date.now() + mins * 60_000, remainingMs: mins * 60_000, totalMs: mins * 60_000 })
  const pauseTimer = () =>
    timer && setTool(timer.endsAt ? { ...timer, endsAt: null, remainingMs: timerRemaining(timer) } : { ...timer, endsAt: Date.now() + timer.remainingMs })

  if (!resource) {
    return (
      <section className={styles.page}>
        <p className={ui.issue}>! That resource isn’t in your library any more.</p>
        <button type="button" className={ui.secondary} onClick={() => go('library')}>
          Back to the Library
        </button>
      </section>
    )
  }
  if (!slides.length) {
    return (
      <section className={styles.page}>
        <p className={ui.issue}>! “{resource.title}” has no slides to present.</p>
        <button type="button" className={ui.secondary} onClick={() => go('library', { id: resource.id })}>
          Back
        </button>
      </section>
    )
  }

  const current = slides[index]
  const next = slides[index + 1]
  const elapsed = formatClock(now - started)

  const tools = (
    <div className={styles.tools} role="group" aria-label="Board tools">
      <button type="button" className={styles.big} onClick={() => move(-1)} disabled={index === 0}>
        ‹ Back
      </button>
      <button type="button" className={styles.big} onClick={() => move(1)} disabled={index === slides.length - 1}>
        Next ›
      </button>
      {current.reveal && (
        <button type="button" className={styles.big} aria-pressed={revealed} onClick={() => setRevealed(!revealed)}>
          {revealed ? 'Hide answer' : 'Reveal answer'}
        </button>
      )}
      <button type="button" className={styles.big} onClick={() => setTool({ kind: 'showme', startedAt: Date.now() })}>
        Show me 3·2·1
      </button>
      <button type="button" className={styles.big} aria-pressed={tool?.kind === 'blank'} onClick={() => setTool(tool?.kind === 'blank' ? null : { kind: 'blank' })}>
        Blank screen
      </button>
      {tool && (
        <button type="button" className={styles.big} onClick={() => setTool(null)}>
          Back to slide
        </button>
      )}
    </div>
  )

  if (single) {
    return (
      <div className={styles.single}>
        <BoardSurface state={state} />
        {toolbar ? (
          <div className={styles.singleBar}>
            {tools}
            <button type="button" className={styles.big} onClick={() => setToolbar(false)}>
              Hide toolbar
            </button>
            <button type="button" className={styles.big} onClick={() => void leaveSingle()}>
              Exit
            </button>
          </div>
        ) : (
          <button type="button" className={styles.showBar} onClick={() => setToolbar(true)}>
            Tools
          </button>
        )}
      </div>
    )
  }

  return (
    <section className={styles.page} aria-labelledby="presenter-heading">
      <div className={styles.top}>
        <h1 id="presenter-heading" className={styles.title}>
          {resource.title}
        </h1>
        <p className={styles.clock} aria-label="Time since you started">
          {elapsed}
        </p>
        <div className={ui.row}>
          <button type="button" className={ui.primary} onClick={() => void openPupilView()}>
            Open pupil view
          </button>
          <button type="button" className={ui.secondary} onClick={() => void presentHere()}>
            Present on this screen
          </button>
          <button type="button" className={ui.secondary} onClick={() => go('emergency')}>
            Emergency lesson
          </button>
          <button type="button" className={ui.quiet} onClick={() => go('library', { id: resource.id })}>
            Finish
          </button>
        </div>
      </div>
      {message && <p className={message.startsWith('!') ? ui.issue : ui.ok}>{message}</p>}
      {showTip && (
        <div className={ui.issue} role="note">
          Tip: turn on Windows “Do not disturb” while you present, so pop-up notifications don’t appear on the board (a web
          app can’t do this for you). Click the bell at the bottom right of the taskbar.{' '}
          <button
            type="button"
            className={ui.quiet}
            onClick={() => {
              setShowTip(false)
              void setMeta('dndTipShown', true)
            }}
          >
            Got it
          </button>
        </div>
      )}

      <div className={styles.layout}>
        <div className={styles.main}>
          <p className={ui.hint}>
            On the board now · slide {index + 1} of {slides.length}
            {tool && ` · showing ${tool.kind === 'showme' ? '3·2·1' : tool.kind}`}
          </p>
          <div className={styles.mirror}>
            <BoardSurface state={state} />
          </div>
          {tools}
        </div>
        <aside className={styles.side}>
          <div>
            <h2 className={styles.sideHeading}>Next</h2>
            {next ? (
              <Themed theme={theme}>
                <SlideView slide={next} number={index + 2} />
              </Themed>
            ) : (
              <p className={ui.muted}>That’s the last slide.</p>
            )}
          </div>
          <div>
            <h2 className={styles.sideHeading}>Your notes (only you can see these)</h2>
            <p className={styles.notes}>{current.notes || 'No notes for this slide.'}</p>
            {current.reveal && !revealed && <p className={ui.hint}>Answer: {current.reveal}</p>}
          </div>
          <div className={ui.form}>
            <h2 className={styles.sideHeading}>Timer</h2>
            <div className={ui.row}>
              {TIMER_PRESETS.map((m) => (
                <button key={m} type="button" className={ui.secondary} onClick={() => startTimer(m)}>
                  {m} min
                </button>
              ))}
            </div>
            {timer && (
              <div className={ui.row}>
                <strong>{formatClock(timerRemaining(timer, now))}</strong>
                <button type="button" className={ui.secondary} onClick={pauseTimer}>
                  {timer.endsAt ? 'Pause' : 'Carry on'}
                </button>
              </div>
            )}
          </div>
          <div className={ui.form}>
            <h2 className={styles.sideHeading}>Random teams</h2>
            <div className={ui.rowEnd}>
              <label className={ui.field}>
                <span>Pupils</span>
                <input type="number" min={2} max={60} value={pupils} onChange={(e) => setPupils(Number(e.target.value) || 2)} />
              </label>
              <label className={ui.field}>
                <span>Teams</span>
                <input type="number" min={2} max={20} value={teamCount} onChange={(e) => setTeamCount(Number(e.target.value) || 2)} />
              </label>
              <button type="button" className={ui.secondary} onClick={() => setTool({ kind: 'teams', teams: randomTeams(pupils, teamCount) })}>
                Make teams
              </button>
            </div>
            <p className={ui.hint}>Pupils use their register numbers, so no names go on the board.</p>
          </div>
          <p className={ui.hint}>Keys: → next, ← back, R reveal, B blank screen.</p>
        </aside>
      </div>
    </section>
  )
}
