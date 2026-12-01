import { useClock } from './useClock'
import { SlideView, Themed } from '../../ui/ContentViews'
import { formatClock, timerRemaining, type BoardState } from './board'
import styles from './Board.module.css'

/** What pupils see. Only ever renders a BoardState (no notes, no menus, no app chrome). */
export function BoardSurface({ state }: { state: BoardState }) {
  const tool = state.tool
  return (
    <Themed theme={state.theme} className={styles.surface}>
      {tool?.kind === 'blank' ? (
        <div className={styles.blank} />
      ) : tool?.kind === 'timer' ? (
        <TimerFace tool={tool} />
      ) : tool?.kind === 'teams' ? (
        <div className={styles.toolFace}>
          <h2 className={styles.toolTitle}>Your teams</h2>
          <ol className={styles.teams}>
            {tool.teams.map((t, i) => (
              <li key={i}>
                <strong>Team {i + 1}</strong>
                <span>{t.join(', ')}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : tool?.kind === 'showme' ? (
        <ShowMe startedAt={tool.startedAt} />
      ) : state.slide ? (
        <div className={styles.slideWrap}>
          <SlideView slide={state.slide} number={state.number} revealed={state.revealed} board />
        </div>
      ) : (
        <div className={styles.toolFace}>
          <p className={styles.waiting}>{state.title}</p>
        </div>
      )}
    </Themed>
  )
}


function TimerFace({ tool }: { tool: Extract<NonNullable<BoardState['tool']>, { kind: 'timer' }> }) {
  const now = useClock()
  const left = timerRemaining(tool, now)
  return (
    <div className={styles.toolFace}>
      <p className={left === 0 ? styles.timerDone : styles.timer} aria-live="polite">
        {left === 0 ? 'Time’s up!' : formatClock(left)}
      </p>
    </div>
  )
}

function ShowMe({ startedAt }: { startedAt: number }) {
  const now = useClock(200)
  const elapsed = (now - startedAt) / 1000
  const text = elapsed < 1 ? '3' : elapsed < 2 ? '2' : elapsed < 3 ? '1' : 'Show me!'
  return (
    <div className={styles.toolFace}>
      <p className={styles.showme}>{text}</p>
    </div>
  )
}
