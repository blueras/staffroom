import { useMemo, useState, type KeyboardEvent } from 'react'
import { useAssessStore } from '../features/assess/assessStore'
import { useLibraryStore } from '../features/library/libraryStore'
import { usePlannerStore } from '../features/planner/plannerStore'
import { useSpecStore } from '../features/specs/specStore'
import { Dialog } from '../ui/Dialog'
import ui from '../ui/controls.module.css'
import { buildIndex, search, type SearchItem } from './search'
import { go } from './useHashRoute'
import styles from './CommandPalette.module.css'

/** Ctrl+K: jump to any page, class, spec point, resource or test. */
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const classes = usePlannerStore((s) => s.classes)
  const specs = useSpecStore((s) => s.specs)
  const resources = useLibraryStore((s) => s.resources)
  const assessments = useAssessStore((s) => s.assessments)
  const index = useMemo(() => buildIndex({ classes, specs, resources, assessments }), [classes, specs, resources, assessments])
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const results = search(index, query)

  const open = (r: SearchItem) => {
    go(r.route, r.params)
    onClose()
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(results.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault()
      open(results[active])
    }
  }

  return (
    <Dialog title="Search Staffroom" open onClose={onClose}>
      <label className={ui.field}>
        <span className={ui.visuallyHidden}>Search</span>
        <input
          autoFocus
          type="search"
          role="combobox"
          aria-expanded
          aria-controls="palette-results"
          aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onKeyDown={onKey}
          placeholder="A page, class, spec point (e.g. 1.2.3), resource or test"
        />
      </label>
      <ul id="palette-results" role="listbox" aria-label="Results" className={styles.list}>
        {results.length === 0 && <li className={ui.muted}>Nothing found.</li>}
        {results.map((r, i) => (
          <li
            key={r.id}
            id={`palette-${r.id}`}
            role="option"
            aria-selected={i === active}
            className={styles.item}
            onMouseEnter={() => setActive(i)}
            onClick={() => open(r)}
          >
            <span className={styles.kind}>{r.kind}</span>
            <span className={styles.label}>{r.label}</span>
            {r.detail && <span className={ui.hint}>{r.detail}</span>}
          </li>
        ))}
      </ul>
      <p className={ui.hint}>↑ ↓ to move, Enter to open, Esc to close.</p>
    </Dialog>
  )
}
