import { useEffect, useState } from 'react'

export type Route =
  | 'today'
  | 'setup'
  | 'planner'
  | 'timetable'
  | 'calendar'
  | 'library'
  | 'create'
  | 'curriculum'
  | 'assess'
  | 'report'
  | 'specs'
  | 'emergency'
  | 'feedback'
  | 'present'
  | 'board'
  | 'themes'
  | 'settings'
const ROUTES: Route[] = ['today', 'setup', 'planner', 'timetable', 'calendar', 'library', 'create', 'curriculum', 'assess', 'report', 'specs', 'emergency', 'feedback', 'present', 'board', 'themes', 'settings']

function read(): Route {
  const name = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  return (ROUTES as string[]).includes(name) ? (name as Route) : 'today'
}

/** Values after "?" in the hash, e.g. #/library?id=123 */
export function hashParams(): URLSearchParams {
  return new URLSearchParams(window.location.hash.split('?')[1] ?? '')
}

export function go(route: Route, params: Record<string, string | undefined> = {}): void {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1]))).toString()
  window.location.hash = `#/${route}${q ? `?${q}` : ''}`
}

/**
 * Tiny hash router ("#/settings"). Hash URLs work on GitHub Pages and offline
 * without any server set-up, and need no extra dependency.
 */
export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(read)
  useEffect(() => {
    const onChange = () => setRoute(read())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function useHashParams(): URLSearchParams {
  const [params, setParams] = useState(hashParams)
  useEffect(() => {
    const onChange = () => setParams(hashParams())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return params
}
