import { useEffect, useState } from 'react'
import { db } from '../data/db'

/** An object URL for a stored file (e.g. a thumbnail), tidied up when no longer shown. */
export function useBlobUrl(fileId: string | undefined): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!fileId) return
    let made: string | undefined
    let cancelled = false
    void db.files.get(fileId).then((f) => {
      if (f && !cancelled) {
        made = URL.createObjectURL(f.blob)
        setUrl(made)
      }
    })
    return () => {
      cancelled = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [fileId])
  return fileId ? url : undefined
}
