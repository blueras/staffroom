import { useEffect, useState } from 'react'

export type Route = 'today' | 'setup' | 'planner' | 'timetable' | 'calendar' | 'themes' | 'settings'
const ROUTES: Route[] = ['today', 'setup', 'planner', 'timetable', 'calendar', 'themes', 'settings']

function read(): Route {
  const name = window.location.hash.replace(/^#\/?/, '')
  return (ROUTES as string[]).includes(name) ? (name as Route) : 'today'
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
