import type PptxGenJS from 'pptxgenjs'
import type { Block, Slide } from '../data/content'
import { hex, officeFont, type ExportTheme } from './common'

type PptxSlide = ReturnType<PptxGenJS['addSlide']>
type TextProps = Parameters<PptxSlide['addText']>[0]

const W = 13.333
const H = 7.5

function blockRuns(blocks: Block[], theme: ExportTheme): TextProps {
  const runs: Exclude<TextProps, string> = []
  const c = theme.colours
  for (const b of blocks) {
    if (b.type === 'paragraph' || b.type === 'callout') {
      runs.push({ text: b.text, options: { breakLine: true, color: hex(b.type === 'callout' ? c.dark : c.text), bold: b.type === 'callout', paraSpaceAfter: 10 } })
    } else if (b.type === 'bullets' || b.type === 'numbered') {
      b.items.forEach((item) =>
        runs.push({
          text: item,
          options: {
            breakLine: true,
            bullet: b.type === 'numbered' ? { type: 'number' } : { characterCode: '25CF', indent: 22 },
            color: hex(c.text),
            paraSpaceAfter: 6,
          },
        }),
      )
    } else if (b.type === 'lines') {
      for (let i = 0; i < b.count; i++) runs.push({ text: '_______________________________________________', options: { breakLine: true, color: hex(c.muted) } })
    }
  }
  return runs
}

function decorate(s: PptxSlide, pptx: PptxGenJS, theme: ExportTheme) {
  if (theme.graphics.decoration !== 'rings') return
  ;[3.2, 4.6, 6].forEach((d) =>
    s.addShape(pptx.ShapeType.ellipse, {
      x: W - d / 2 - 0.2,
      y: -d / 2 + 0.2,
      w: d,
      h: d,
      line: { color: hex(theme.colours.primaryTint), width: 2 },
      fill: { type: 'none' } as never,
    }),
  )
}

function heading(s: PptxSlide, pptx: PptxGenJS, theme: ExportTheme, text: string, n: number) {
  const c = theme.colours
  let x = 0.6
  if (theme.headings === 'numbered-dot') {
    s.addShape(pptx.ShapeType.ellipse, { x: 0.6, y: 0.55, w: 0.55, h: 0.55, fill: { color: hex(c.accent) }, line: { color: hex(c.accentLight), width: 4 } })
    s.addText(String(n), { x: 0.6, y: 0.55, w: 0.55, h: 0.55, align: 'center', valign: 'middle', bold: true, fontSize: 16, color: hex(c.surface), fontFace: officeFont(theme.fonts.slide) })
    x = 1.35
  }
  s.addText(text, { x, y: 0.4, w: W - x - 1.5, h: 0.85, fontSize: 34, bold: true, color: hex(c.primary), fontFace: officeFont(theme.fonts.slide), valign: 'middle' })
  if (theme.headings === 'underline') s.addShape(pptx.ShapeType.line, { x: 0.6, y: 1.3, w: 5, h: 0, line: { color: hex(c.accent), width: 3 } })
}

/** Builds a .pptx in the browser using the chosen resource theme. */
export async function buildPptx(title: string, slides: Slide[], theme: ExportTheme): Promise<Blob> {
  const { default: Pptx } = await import('pptxgenjs')
  const pptx = new Pptx()
  pptx.layout = 'LAYOUT_WIDE'
  pptx.title = title
  pptx.company = ''
  pptx.author = ''
  const c = theme.colours

  slides.forEach((sl, i) => {
    const s = pptx.addSlide()
    s.background = { color: hex(c.paper) }
    decorate(s, pptx, theme)
    heading(s, pptx, theme, sl.title, i + 1)

    let y = 1.6
    const table = sl.blocks.find((b) => b.type === 'table')
    const chart = sl.blocks.find((b) => b.type === 'chart')
    const textBlocks = sl.blocks.filter((b) => b.type !== 'table' && b.type !== 'chart')
    const callouts = textBlocks.filter((b) => b.type === 'callout')
    if (callouts.length) {
      for (const cb of callouts) {
        s.addText(cb.type === 'callout' ? cb.text : '', {
          x: 0.6, y, w: W - 1.2, h: 0.9, fontSize: 20, bold: true, color: hex(c.dark),
          fill: { color: hex(c.primaryTint) }, fontFace: officeFont(theme.fonts.body), rectRadius: 0.1, shape: pptx.ShapeType.roundRect, margin: 12,
        })
        y += 1.05
      }
    }
    const rest = textBlocks.filter((b) => b.type !== 'callout')
    if (rest.length) {
      const h = table ? 2.4 : H - y - (sl.reveal ? 1.3 : 0.5)
      s.addText(blockRuns(rest, theme), { x: 0.6, y, w: W - 1.2, h, fontSize: 22, valign: 'top', fontFace: officeFont(theme.fonts.body), color: hex(c.text) })
      y += h + 0.1
    }
    if (table && table.type === 'table') {
      s.addTable(
        table.rows.map((r, ri) =>
          r.map((cell) => ({
            text: cell,
            options: { bold: table.header && ri === 0, fill: { color: hex(table.header && ri === 0 ? c.primaryTint : c.surface) }, color: hex(c.text) },
          })),
        ),
        { x: 0.6, y, w: W - 1.2, fontSize: 16, fontFace: officeFont(theme.fonts.body), border: { type: 'solid', color: hex(c.border), pt: 1 } },
      )
      y += table.rows.length * 0.42 + 0.2
    }
    if (chart && chart.type === 'chart') {
      // A real PowerPoint chart, so it can be edited in PowerPoint.
      s.addChart(pptx.ChartType.bar, [{ name: chart.title, labels: chart.labels, values: chart.values }], {
        x: 0.6, y: Math.min(y, H - 2.6), w: W - 1.2, h: Math.max(2.4, H - y - 0.3), barDir: 'bar', chartColors: [hex(c.primary)],
        showValue: true, dataLabelFormatCode: '0"%"', valAxisMaxVal: 100, valAxisMinVal: 0,
        catAxisLabelFontFace: officeFont(theme.fonts.body), valAxisLabelFontFace: officeFont(theme.fonts.body),
        catAxisLabelColor: hex(c.text), valAxisLabelColor: hex(c.muted), showTitle: true, title: chart.title,
        titleFontFace: officeFont(theme.fonts.slide), titleColor: hex(c.primary), catAxisOrientation: 'minMax',
      })
    }
    if (sl.reveal) {
      // The answer goes on the next slide so it isn't visible too early.
      s.addText('Answer on the next slide', { x: 0.6, y: H - 0.9, w: 6, h: 0.5, fontSize: 14, italic: true, color: hex(c.muted) })
    }
    if (sl.notes) s.addNotes(sl.notes)

    if (sl.reveal) {
      const a = pptx.addSlide()
      a.background = { color: hex(c.paper) }
      decorate(a, pptx, theme)
      heading(a, pptx, theme, `${sl.title}: answer`, i + 1)
      a.addText(sl.reveal, {
        x: 0.6, y: 1.7, w: W - 1.2, h: 2, fontSize: 26, bold: true, color: hex(c.dark), fill: { color: hex(c.accentLight) },
        fontFace: officeFont(theme.fonts.body), margin: 16, valign: 'top',
      })
    }
  })

  return (await pptx.write({ outputType: 'blob' })) as Blob
}
