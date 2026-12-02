import { create } from 'zustand'
import { db } from '../../data/db'
import { newId } from '../../data/repository'
import { loadSpecIndex } from './specs'
import type { Spec, SpecPoint } from './types'

interface SpecState {
  specs: Spec[]
  loaded: boolean
  load: () => Promise<void>
  add: (s: Omit<Spec, 'id' | 'source' | 'createdAt'>) => Promise<Spec>
  update: (s: Spec) => Promise<void>
  remove: (id: string) => Promise<void>
}

async function loadBundled(): Promise<Spec[]> {
  const index = await loadSpecIndex()
  const out: Spec[] = []
  for (const s of index) {
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}data/specs/${encodeURIComponent(s.id)}.json`)
      if (!res.ok) continue
      const full = (await res.json()) as { points?: SpecPoint[] }
      out.push({ ...s, points: full.points ?? [], source: 'bundled' })
    } catch {
      // Skip a broken file rather than failing everything.
    }
  }
  return out
}

export const useSpecStore = create<SpecState>((set) => ({
  specs: [],
  loaded: false,
  async load() {
    const [user, bundled] = await Promise.all([db.specs.toArray(), loadBundled()])
    set({ specs: [...bundled, ...user].sort((a, b) => specLabel(a).localeCompare(specLabel(b))), loaded: true })
  },
  async add(s) {
    const spec: Spec = { ...s, id: newId(), source: 'user', createdAt: new Date().toISOString() }
    await db.specs.put(spec)
    set((st) => ({ specs: [...st.specs, spec].sort((a, b) => specLabel(a).localeCompare(specLabel(b))) }))
    return spec
  },
  async update(s) {
    await db.specs.put(s)
    set((st) => ({ specs: st.specs.map((x) => (x.id === s.id ? s : x)) }))
  },
  async remove(id) {
    await db.specs.delete(id)
    set((st) => ({ specs: st.specs.filter((x) => x.id !== id) }))
  },
}))

export const specLabel = (s: Pick<Spec, 'board' | 'qualification' | 'code'>) =>
  [s.board, s.qualification, s.code && `(${s.code})`].filter(Boolean).join(' ')

/** "1.2.3 Title" for a point, and its whole chain of parents for context. */
export function pointLabel(p: SpecPoint): string {
  return `${p.ref} ${p.title}`
}

export function pointWithParents(spec: Spec, p: SpecPoint): SpecPoint[] {
  const chain: SpecPoint[] = [p]
  let cur = p
  while (cur.parentRef) {
    const parent = spec.points.find((x) => x.ref === cur.parentRef)
    if (!parent || chain.includes(parent)) break
    chain.unshift(parent)
    cur = parent
  }
  return chain
}

/** A point and everything beneath it (choosing "1.2" includes 1.2.1, 1.2.2 …). */
export function withChildren(spec: Spec, refs: string[]): SpecPoint[] {
  const chosen = new Set(refs)
  let grew = true
  while (grew) {
    grew = false
    for (const p of spec.points) if (p.parentRef && chosen.has(p.parentRef) && !chosen.has(p.ref)) {
      chosen.add(p.ref)
      grew = true
    }
  }
  return spec.points.filter((p) => chosen.has(p.ref))
}
