/**
 * "Paste, then forget". Reads marks pasted from a spreadsheet and returns ONLY the class average
 * per question and how many rows there were. Text columns (names) are ignored and nothing
 * row-by-row is returned, so individual pupils' marks are never stored (CLAUDE.md rule 1).
 */
export interface PasteSummary {
  averages: number[]
  rows: number
  ignoredColumns: number
  headers?: string[]
}

const cell = (s: string) => s.trim().replace(/%$/, '')
const isNum = (s: string) => /^-?\d+(\.\d+)?$/.test(cell(s))

export function summarisePaste(text: string): PasteSummary | null {
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.split(/\t|,(?=(?:[^"]*"[^"]*")*[^"]*$)/)).filter((r) => r.some((c) => c.trim()))
  if (!lines.length) return null
  const width = Math.max(...lines.map((r) => r.length))
  // A column is a marks column if most non-blank cells in it are numbers.
  const numeric: boolean[] = []
  for (let c = 0; c < width; c++) {
    const vals = lines.map((r) => (r[c] ?? '').trim()).filter(Boolean)
    const nums = vals.filter(isNum).length
    numeric[c] = vals.length > 0 && nums / vals.length >= 0.6
  }
  const cols = numeric.map((n, i) => (n ? i : -1)).filter((i) => i >= 0)
  if (!cols.length) return null
  // A first row with no numbers in the marks columns is a header row.
  const headerRow = cols.every((c) => !isNum(lines[0][c] ?? '')) ? lines[0] : undefined
  const body = headerRow ? lines.slice(1) : lines
  const rows = body.filter((r) => cols.some((c) => isNum(r[c] ?? '')))
  if (!rows.length) return null
  const averages = cols.map((c) => {
    const vals = rows.map((r) => (r[c] ?? '').trim()).filter(isNum).map((v) => Number(cell(v)))
    return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : 0
  })
  return {
    averages,
    rows: rows.length,
    ignoredColumns: width - cols.length,
    headers: headerRow ? cols.map((c) => (headerRow[c] ?? '').trim()) : undefined,
  }
}
