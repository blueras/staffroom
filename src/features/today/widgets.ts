export const WIDGETS = [
  { id: 'lessons', label: 'Today’s lessons' },
  { id: 'duties', label: 'Duties and meetings' },
  { id: 'todos', label: 'To-dos' },
  { id: 'comingUp', label: 'Coming up' },
  { id: 'links', label: 'Quick links' },
  { id: 'whatsNew', label: 'What’s new' },
] as const

export type WidgetId = (typeof WIDGETS)[number]['id']

/** Saved layout first, then any widgets added in later versions, unknown ids dropped. */
export function widgetLayout(saved: { id: string; hidden: boolean }[]): { id: WidgetId; hidden: boolean }[] {
  const known = new Set<string>(WIDGETS.map((w) => w.id))
  const kept = saved.filter((w) => known.has(w.id)) as { id: WidgetId; hidden: boolean }[]
  const missing = WIDGETS.filter((w) => !kept.some((k) => k.id === w.id)).map((w) => ({ id: w.id, hidden: false }))
  return [...kept, ...missing]
}

export function moveWidget<T>(list: T[], index: number, by: -1 | 1): T[] {
  const to = index + by
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  ;[next[index], next[to]] = [next[to], next[index]]
  return next
}

export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}
