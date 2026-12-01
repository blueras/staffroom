/**
 * Exam board specifications. These come ONLY from JSON files the owner adds to public/data/specs/
 * from official documents (CLAUDE.md rule 4). index.json lists them:
 * [{ "id": "ocr-j277", "board": "OCR", "qualification": "GCSE Computer Science", "code": "J277", "version": "..." }]
 */
export interface SpecSummary {
  id: string
  board: string
  qualification: string
  code: string
  version?: string
}

export async function loadSpecIndex(): Promise<SpecSummary[]> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/specs/index.json`)
    if (!res.ok) return []
    const data: unknown = await res.json()
    return Array.isArray(data)
      ? data.filter((s): s is SpecSummary => Boolean(s && typeof s.id === 'string' && typeof s.qualification === 'string'))
      : []
  } catch {
    return []
  }
}
