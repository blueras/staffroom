import { useEffect, useState } from 'react'
import { enterFullscreen } from '../../platform/displays'
import { openChannel, type BoardState } from './board'
import { BoardSurface } from './BoardSurface'
import styles from './Board.module.css'

/**
 * The pupil view (opened in its own window). It has no menus or app chrome and only shows
 * what the presenter sends through the board channel.
 */
export function BoardPage() {
  const [state, setState] = useState<BoardState | null>(null)
  const [hint, setHint] = useState(true)

  useEffect(() => {
    const ch = openChannel((m) => {
      if (m.type === 'state') setState(m.state)
      if (m.type === 'closed') window.close()
    })
    ch.send({ type: 'hello' })
    document.title = 'Staffroom board'
    return ch.close
  }, [])

  return (
    <div
      className={styles.boardPage}
      onClick={() => {
        setHint(false)
        void enterFullscreen()
      }}
    >
      {state ? <BoardSurface state={state} /> : <div className={styles.waitingPage}>Waiting for the presenter…</div>}
      {hint && (
        <p className={styles.fullscreenHint}>Click anywhere, or press F11, to fill the screen.</p>
      )}
    </div>
  )
}
