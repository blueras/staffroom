/**
 * Opening the pupil view on the classroom screen. Uses the Window Management API (Chrome/Edge)
 * to put it on the second display when allowed; otherwise opens a normal window to drag across.
 */
interface ScreenDetailed {
  availLeft: number
  availTop: number
  availWidth: number
  availHeight: number
  isPrimary?: boolean
}
interface ScreenDetails {
  screens: ScreenDetailed[]
  currentScreen: ScreenDetailed
}

declare global {
  interface Window {
    getScreenDetails?: () => Promise<ScreenDetails>
  }
}

export type BoardWindowResult = { win: Window; placed: 'second-screen' | 'window' } | { win: null; placed: 'blocked' }

export async function openBoardWindow(url: string): Promise<BoardWindowResult> {
  let features = 'popup,width=1280,height=720'
  let placed: 'second-screen' | 'window' = 'window'
  try {
    if (window.getScreenDetails) {
      const details = await window.getScreenDetails()
      const other = details.screens.find((s) => s !== details.currentScreen)
      if (other) {
        features = `popup,left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight}`
        placed = 'second-screen'
      }
    }
  } catch {
    // Permission refused or not supported: fall back to a normal window.
  }
  const win = window.open(url, 'staffroom-board', features)
  return win ? { win, placed } : { win: null, placed: 'blocked' }
}

export async function enterFullscreen(el: Element = document.documentElement): Promise<void> {
  try {
    if (!document.fullscreenElement) await el.requestFullscreen()
  } catch {
    // Not allowed (e.g. no click yet): the user can press F11.
  }
}

export async function exitFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
  } catch {
    // ignore
  }
}
