import { useEffect, useState } from 'react'

/** The current time in ms, refreshed on a timer (keeps rendering pure). */
export function useClock(ms = 250): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}
