import type { ImportedContent, ResourceContent, Slide } from '../../data/content'
import type { Resource } from '../../data/types'
import type { Theme } from '../themes/types'

/** Board tools (CLAUDE.md §11.6). */
export type BoardTool =
  | { kind: 'timer'; endsAt: number | null; remainingMs: number; totalMs: number }
  | { kind: 'teams'; teams: number[][] }
  | { kind: 'showme'; startedAt: number }
  | { kind: 'blank' }

/** Everything the pupil view is allowed to know. Built only by boardState(), which drops notes. */
export interface BoardState {
  title: string
  theme: Theme
  slide: Slide | null
  number: number
  total: number
  revealed: boolean
  tool: BoardTool | null
}

/** Board-safe copy of a slide: speaker notes are removed, and the answer only travels once revealed. */
export function boardSlide(slide: Slide, revealed: boolean): Slide {
  const { notes: _notes, reveal, ...rest } = slide
  return { ...rest, ...(reveal ? { reveal: revealed ? reveal : '' } : {}) }
}

export function boardState(args: {
  title: string
  theme: Theme
  slides: Slide[]
  index: number
  revealed: boolean
  tool: BoardTool | null
}): BoardState {
  const slide = args.slides[args.index]
  return {
    title: args.title,
    theme: args.theme,
    slide: slide ? boardSlide(slide, args.revealed) : null,
    number: args.index + 1,
    total: args.slides.length,
    revealed: args.revealed,
    tool: args.tool,
  }
}

/** Slides for presenting a resource: made slides as they are, imported PowerPoints as text. */
export function slidesFor(r: Resource): Slide[] {
  const c = r.content as ResourceContent
  if (c?.kind === 'made') return c.slides ?? []
  if (c?.kind === 'imported' && r.type === 'slides') {
    return (c as ImportedContent).pages.map((text, i) => {
      const lines = text.split('\n').filter(Boolean)
      return { title: lines[0] ?? `Slide ${i + 1}`, blocks: lines.length > 1 ? [{ type: 'bullets' as const, items: lines.slice(1) }] : [] }
    })
  }
  return []
}

/** Shuffles pupil numbers 1..n into teams as evenly as possible. */
export function randomTeams(pupils: number, teams: number, random: () => number = Math.random): number[][] {
  const n = Math.max(1, Math.floor(pupils))
  const t = Math.min(n, Math.max(1, Math.floor(teams)))
  const numbers = Array.from({ length: n }, (_, i) => i + 1)
  for (let i = numbers.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[numbers[i], numbers[j]] = [numbers[j], numbers[i]]
  }
  const out: number[][] = Array.from({ length: t }, () => [])
  numbers.forEach((num, i) => out[i % t].push(num))
  return out.map((team) => team.sort((a, b) => a - b))
}

export function timerRemaining(tool: Extract<BoardTool, { kind: 'timer' }>, now = Date.now()): number {
  return tool.endsAt ? Math.max(0, tool.endsAt - now) : tool.remainingMs
}

export function formatClock(ms: number): string {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const CHANNEL = 'staffroom-board'

export type BoardMessage = { type: 'state'; state: BoardState } | { type: 'hello' } | { type: 'closed' }

export function openChannel(onMessage: (m: BoardMessage) => void): { send: (m: BoardMessage) => void; close: () => void } {
  if (typeof BroadcastChannel === 'undefined') return { send: () => {}, close: () => {} }
  const ch = new BroadcastChannel(CHANNEL)
  ch.onmessage = (e: MessageEvent<BoardMessage>) => onMessage(e.data)
  return { send: (m) => ch.postMessage(m), close: () => ch.close() }
}
