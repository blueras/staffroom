import { create } from 'zustand'
import { db } from '../../data/db'
import { newId } from '../../data/repository'
import type { Assessment, ClassResult, Scheme } from './types'

interface AssessState {
  loaded: boolean
  assessments: Assessment[]
  results: ClassResult[]
  schemes: Scheme[]
  load: () => Promise<void>
  saveAssessment: (a: Omit<Assessment, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Assessment>
  removeAssessment: (id: string) => Promise<void>
  saveResult: (r: Omit<ClassResult, 'id' | 'createdAt'> & { id?: string }) => Promise<ClassResult>
  removeResult: (id: string) => Promise<void>
  saveScheme: (s: Omit<Scheme, 'id' | 'updatedAt'> & { id?: string }) => Promise<Scheme>
}

const upsert = <T extends { id: string }>(list: T[], x: T) => [...list.filter((y) => y.id !== x.id), x]

export const useAssessStore = create<AssessState>((set, get) => ({
  loaded: false,
  assessments: [],
  results: [],
  schemes: [],
  async load() {
    const [assessments, results, schemes] = await Promise.all([db.assessments.toArray(), db.classResults.toArray(), db.schemes.toArray()])
    set({ assessments, results, schemes, loaded: true })
  },
  async saveAssessment(a) {
    const now = new Date().toISOString()
    const old = a.id ? get().assessments.find((x) => x.id === a.id) : undefined
    const rec: Assessment = { ...a, id: a.id ?? newId(), createdAt: old?.createdAt ?? now, updatedAt: now }
    await db.assessments.put(rec)
    set((s) => ({ assessments: upsert(s.assessments, rec) }))
    return rec
  },
  async removeAssessment(id) {
    const resultIds = get().results.filter((r) => r.assessmentId === id).map((r) => r.id)
    await db.transaction('rw', db.assessments, db.classResults, async () => {
      await db.assessments.delete(id)
      await db.classResults.bulkDelete(resultIds)
    })
    set((s) => ({ assessments: s.assessments.filter((a) => a.id !== id), results: s.results.filter((r) => r.assessmentId !== id) }))
  },
  async saveResult(r) {
    const old = r.id ? get().results.find((x) => x.id === r.id) : undefined
    // Only class-level fields are ever stored.
    const rec: ClassResult = {
      id: r.id ?? newId(),
      assessmentId: r.assessmentId,
      classId: r.classId,
      date: r.date,
      averages: r.averages,
      sat: r.sat,
      method: r.method,
      createdAt: old?.createdAt ?? new Date().toISOString(),
    }
    await db.classResults.put(rec)
    set((s) => ({ results: upsert(s.results, rec) }))
    return rec
  },
  async removeResult(id) {
    await db.classResults.delete(id)
    set((s) => ({ results: s.results.filter((r) => r.id !== id) }))
  },
  async saveScheme(sc) {
    const rec: Scheme = { ...sc, id: sc.id ?? newId(), updatedAt: new Date().toISOString() }
    await db.schemes.put(rec)
    set((s) => ({ schemes: upsert(s.schemes, rec) }))
    return rec
  },
}))
