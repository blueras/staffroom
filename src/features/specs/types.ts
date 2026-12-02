/** A specification point, copied from an official exam board document. Never generated. */
export interface SpecPoint {
  id: string
  /** The board's own reference, e.g. "1.2.3" or "3.1a". */
  ref: string
  title: string
  parentRef?: string
}

export interface Spec {
  id: string
  board: string
  qualification: string
  code: string
  version?: string
  points: SpecPoint[]
  /** "bundled" = shipped in public/data/specs; "user" = added by the user in the app. */
  source: 'bundled' | 'user'
  createdAt?: string
}
