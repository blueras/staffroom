/**
 * Reads the text (and a thumbnail where there is one) from .pptx, .docx and .pdf files,
 * all inside the browser. Nothing is uploaded anywhere.
 */
export type ImportKind = 'pptx' | 'docx' | 'pdf'

export interface Extracted {
  kind: ImportKind
  pages: string[]
  thumbnail?: Blob
}

export function kindOf(name: string): ImportKind | null {
  const ext = name.toLowerCase().split('.').pop()
  return ext === 'pptx' || ext === 'docx' || ext === 'pdf' ? ext : null
}

const decode = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')

/** Text from Office XML: one line per paragraph. */
function paragraphs(xml: string, para: string, run: string): string[] {
  const out: string[] = []
  for (const p of xml.split(`</${para}>`)) {
    const re = new RegExp(`<${run}(?:\\s[^>]*)?>([^<]*)</${run}>`, 'g')
    const text = [...p.matchAll(re)].map((m) => decode(m[1])).join('')
    if (text.trim()) out.push(text.trim())
  }
  return out
}

async function officeThumbnail(zip: import('jszip')): Promise<Blob | undefined> {
  const name = Object.keys(zip.files).find((n) => /^docProps\/thumbnail\.(jpe?g|png)$/i.test(n))
  if (!name) return undefined
  const type = name.toLowerCase().endsWith('png') ? 'image/png' : 'image/jpeg'
  return new Blob([await zip.file(name)!.async('arraybuffer')], { type })
}

export async function extractOffice(data: ArrayBuffer, kind: 'pptx' | 'docx'): Promise<Extracted> {
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(data)
  if (kind === 'pptx') {
    const slides = Object.keys(zip.files)
      .map((n) => /^ppt\/slides\/slide(\d+)\.xml$/.exec(n))
      .filter((m): m is RegExpExecArray => Boolean(m))
      .sort((a, b) => Number(a[1]) - Number(b[1]))
    const pages = await Promise.all(
      slides.map(async (m) => paragraphs(await zip.file(m[0])!.async('string'), 'a:p', 'a:t').join('\n')),
    )
    return { kind, pages, thumbnail: await officeThumbnail(zip) }
  }
  const doc = zip.file('word/document.xml')
  if (!doc) throw new Error('Not a Word document')
  const paras = paragraphs(await doc.async('string'), 'w:p', 'w:t')
  // Group into chunks so long documents show as readable "pages".
  const pages: string[] = []
  for (let i = 0; i < paras.length; i += 30) pages.push(paras.slice(i, i + 30).join('\n'))
  return { kind, pages, thumbnail: await officeThumbnail(zip) }
}

const MAX_PDF_PAGES = 60

export async function extractPdf(data: ArrayBuffer): Promise<Extracted> {
  const pdfjs = await import('pdfjs-dist')
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const task = pdfjs.getDocument({ data: new Uint8Array(data) })
  const pdf = await task.promise
  const pages: string[] = []
  for (let i = 1; i <= Math.min(pdf.numPages, MAX_PDF_PAGES); i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    // Keep the document's own line breaks (pdf.js marks them with hasEOL).
    const text = content.items.map((it) => ('str' in it ? it.str + (it.hasEOL ? '\n' : ' ') : '')).join('')
    pages.push(text.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n'))
  }
  let thumbnail: Blob | undefined
  try {
    const page = await pdf.getPage(1)
    const viewport = page.getViewport({ scale: 0.5 })
    const canvas = document.createElement('canvas')
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise
    thumbnail = await new Promise<Blob | undefined>((r) => canvas.toBlob((b) => r(b ?? undefined), 'image/jpeg', 0.7))
  } catch {
    // No thumbnail: fine.
  }
  await task.destroy()
  return { kind: 'pdf', pages, thumbnail }
}

export async function extractFile(data: ArrayBuffer, name: string): Promise<Extracted> {
  const kind = kindOf(name)
  if (!kind) throw new Error('Unsupported file')
  return kind === 'pdf' ? extractPdf(data) : extractOffice(data, kind)
}

export async function sha256(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
