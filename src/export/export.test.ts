// @vitest-environment node
import JSZip from 'jszip'
import type { Sheet, Slide } from '../data/content'
import { PRESETS } from '../features/themes/presets'
import { buildDocx } from './docx'
import { buildPptx } from './pptx'

const slides: Slide[] = [
  { title: 'Binary addition', blocks: [{ type: 'bullets', items: ['0 + 0 = 0', '1 + 1 = 10'] }], notes: 'Teacher only', reveal: '1011' },
  { title: 'Key words', blocks: [{ type: 'table', header: true, rows: [['Word', 'Meaning'], ['Bit', 'A 0 or 1']] }] },
]
const sheet: Sheet = {
  title: 'Binary worksheet',
  subtitle: 'Year 10',
  sections: [
    { heading: 'Do now', blocks: [{ type: 'numbered', items: ['What is a bit?'] }, { type: 'lines', count: 2 }] },
    { heading: 'Main task', blocks: [{ type: 'callout', text: 'Work in pairs' }] },
  ],
}
const calm = PRESETS.find((p) => p.id === 'plum-olive')!
const bold = PRESETS.find((p) => p.id === 'bold-playful')!

async function unzipText(blob: Blob, pattern: RegExp): Promise<string> {
  const zip = await JSZip.loadAsync(await blob.arrayBuffer())
  const names = Object.keys(zip.files).filter((n) => pattern.test(n)).sort()
  return (await Promise.all(names.map((n) => zip.file(n)!.async('string')))).join('\n')
}

describe('PowerPoint export', () => {
  it('contains the slides, notes and an answer slide, in the theme', async () => {
    const blob = await buildPptx('Binary', slides, calm)
    const xml = await unzipText(blob, /^ppt\/slides\/slide\d+\.xml$/)
    expect(xml).toContain('Binary addition')
    expect(xml).toContain('1 + 1 = 10')
    expect(xml).toContain('Binary addition: answer')
    expect(xml).toContain('1011')
    expect(xml).toContain(calm.colours.primary.slice(1))
    expect(xml).toContain('Lexend')
    const notes = await unzipText(blob, /^ppt\/notesSlides\/notesSlide\d+\.xml$/)
    expect(notes).toContain('Teacher only')
  })

  it('looks clearly different in another preset', async () => {
    const a = await unzipText(await buildPptx('Binary', slides, calm), /^ppt\/slides\/slide1\.xml$/)
    const b = await unzipText(await buildPptx('Binary', slides, bold), /^ppt\/slides\/slide1\.xml$/)
    expect(b).toContain(bold.colours.primary.slice(1))
    expect(b).toContain('Space Grotesk')
    expect(b).not.toContain(calm.colours.primary.slice(1))
    expect(a).not.toBe(b)
  })
})

describe('Word export', () => {
  it('contains the sheet, in the theme', async () => {
    const xml = await unzipText(await buildDocx(sheet, calm), /^word\/document\.xml$/)
    expect(xml).toContain('Binary worksheet')
    expect(xml).toContain('Do now')
    expect(xml).toContain('What is a bit?')
    expect(xml).toContain('Work in pairs')
    expect(xml).toContain(calm.colours.primary.slice(1))
    expect(xml).toContain('Lexend')
  })

  it('looks clearly different in another preset', async () => {
    const xml = await unzipText(await buildDocx(sheet, bold), /^word\/document\.xml$/)
    expect(xml).toContain(bold.colours.primary.slice(1))
    expect(xml).toContain('Space Grotesk')
  })
})

describe('charts in exports', () => {
  const chartSlide: Slide = { title: 'Results', blocks: [{ type: 'chart', title: 'By spec point', labels: ['1.1', '1.2'], values: [72, 38] }] }
  it('becomes a real chart in PowerPoint', async () => {
    const blob = await buildPptx('Report', [chartSlide], calm)
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    expect(Object.keys(zip.files).some((n) => /^ppt\/charts\/chart\d+\.xml$/.test(n))).toBe(true)
  })
  it('becomes a table in Word', async () => {
    const xml = await unzipText(await buildDocx({ title: 'R', sections: [{ heading: 'Data', blocks: chartSlide.blocks }] }, calm), /^word\/document\.xml$/)
    expect(xml).toContain('By spec point')
    expect(xml).toContain('72%')
  })
})
