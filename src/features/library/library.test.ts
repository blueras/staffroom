// @vitest-environment node
import JSZip from 'jszip'
import { db } from '../../data/db'
import { extractOffice } from './extract'
import { possibleDuplicates, searchResources, useLibraryStore } from './libraryStore'

async function pptx(slides: string[][]): Promise<ArrayBuffer> {
  const zip = new JSZip()
  slides.forEach((paras, i) =>
    zip.file(
      `ppt/slides/slide${i + 1}.xml`,
      `<p:sld><p:cSld>${paras.map((t) => `<a:p><a:r><a:t>${t}</a:t></a:r></a:p>`).join('')}</p:cSld></p:sld>`,
    ),
  )
  zip.file('docProps/thumbnail.jpeg', new Uint8Array([1, 2, 3]))
  return zip.generateAsync({ type: 'arraybuffer' })
}

async function docx(paras: string[]): Promise<ArrayBuffer> {
  const zip = new JSZip()
  zip.file('word/document.xml', `<w:document><w:body>${paras.map((t) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`).join('')}</w:body></w:document>`)
  return zip.generateAsync({ type: 'arraybuffer' })
}

const file = async (name: string, data: ArrayBuffer | Promise<ArrayBuffer>) => new File([await data], name)

describe('extracting text', () => {
  it('reads PowerPoint slides in order, with the thumbnail', async () => {
    const r = await extractOffice(await pptx([['Binary', 'Bits &amp; bytes'], ['Slide two']]), 'pptx')
    expect(r.pages).toEqual(['Binary\nBits & bytes', 'Slide two'])
    expect(r.thumbnail?.type).toBe('image/jpeg')
  })

  it('reads Word paragraphs', async () => {
    const r = await extractOffice(await docx(['Worksheet', 'Question 1']), 'docx')
    expect(r.pages).toEqual(['Worksheet\nQuestion 1'])
  })
})

describe('library import', () => {
  beforeEach(async () => {
    await Promise.all([db.resources.clear(), db.files.clear(), db.resourceVersions.clear()])
    useLibraryStore.setState({ resources: [] })
  })

  it('imports a folder of 20 files with progress, tags from folders, and skips duplicates', async () => {
    const items = await Promise.all(
      Array.from({ length: 20 }, async (_, i) => ({
        file: await file(`Lesson ${i + 1}.pptx`, pptx([[`Topic ${i + 1}`, i === 7 ? 'Logic gates' : 'Intro']])),
        path: i < 10 ? 'Year 10/Binary' : 'Year 11',
      })),
    )
    items.push({ file: await file('Copy of lesson 1.pptx', items[0].file.arrayBuffer()), path: 'Old' })
    const progress: number[] = []
    const result = await useLibraryStore.getState().importFiles(items, (p) => progress.push(p.done))

    expect(result.imported).toBe(20)
    expect(result.duplicates).toEqual(['Copy of lesson 1.pptx'])
    expect(progress.at(-1)).toBe(21)
    const { resources } = useLibraryStore.getState()
    expect(resources).toHaveLength(20)
    expect(resources.find((r) => r.title === 'Lesson 1')?.tags).toEqual(['Year 10', 'Binary'])
    expect(await db.files.count()).toBe(40) // originals + thumbnails
    expect(searchResources(resources, { query: 'logic gates' }).map((r) => r.title)).toEqual(['Lesson 8'])
  })

  it('keeps an earlier version when a changed file is imported again', async () => {
    const { importFiles } = useLibraryStore.getState()
    await importFiles([{ file: await file('Plan.docx', docx(['Version one'])) }])
    const result = await importFiles([{ file: await file('Plan.docx', docx(['Version two'])) }])
    expect(result.updated).toBe(1)
    const [r] = useLibraryStore.getState().resources
    expect(r.version).toBe(2)
    const versions = await useLibraryStore.getState().versions(r.id)
    expect(versions).toHaveLength(1)
    await useLibraryStore.getState().restoreVersion(versions[0])
    expect(searchResources(useLibraryStore.getState().resources, { query: 'version one' })).toHaveLength(1)
  })

  it('rejects files it can’t read', async () => {
    const result = await useLibraryStore.getState().importFiles([{ file: new File(['nope'], 'broken.pptx') }, { file: new File(['x'], 'notes.txt') }])
    expect(result.failed).toEqual(['broken.pptx', 'notes.txt'])
  })

  it('finds favourites and possible duplicates', async () => {
    const { importFiles, update } = useLibraryStore.getState()
    await importFiles([{ file: await file('Loops.pptx', pptx([['a']])) }, { file: await file('loops.docx', docx(['b'])) }])
    const [first] = useLibraryStore.getState().resources
    await update(first.id, { favourite: true })
    expect(searchResources(useLibraryStore.getState().resources, { query: '', favourites: true })).toHaveLength(1)
    expect(possibleDuplicates(useLibraryStore.getState().resources)).toHaveLength(1)
  })
})
