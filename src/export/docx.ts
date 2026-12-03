import type { Block, Sheet } from '../data/content'
import { hex, officeFont, type ExportTheme } from './common'

/** Builds a Word document in the browser using the chosen resource theme. */
export async function buildDocx(sheet: Sheet, theme: ExportTheme): Promise<Blob> {
  const d = await import('docx')
  const c = theme.colours
  const body = officeFont(theme.fonts.body)
  const headingFont = officeFont(theme.fonts.heading)

  const para = (text: string, opts: { bold?: boolean; color?: string; shading?: string } = {}) =>
    new d.Paragraph({
      spacing: { after: 120 },
      shading: opts.shading ? { type: d.ShadingType.CLEAR, fill: opts.shading, color: 'auto' } : undefined,
      children: [new d.TextRun({ text, bold: opts.bold, color: opts.color ?? hex(c.text), font: body, size: 24 })],
    })

  const blocks = (bs: Block[]) =>
    bs.flatMap((b): (InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>)[] => {
      switch (b.type) {
        case 'paragraph':
          return [para(b.text)]
        case 'callout':
          return [para(b.text, { bold: true, color: hex(c.dark), shading: hex(c.primaryTint) })]
        case 'bullets':
          return b.items.map(
            (it) =>
              new d.Paragraph({
                bullet: { level: 0 },
                spacing: { after: 80 },
                children: [new d.TextRun({ text: it, font: body, size: 24, color: hex(c.text) })],
              }),
          )
        case 'numbered':
          return b.items.map(
            (it, i) =>
              new d.Paragraph({
                spacing: { after: 80 },
                indent: { left: 360, hanging: 360 },
                children: [new d.TextRun({ text: `${i + 1}.\t${it}`, font: body, size: 24, color: hex(c.text) })],
              }),
          )
        case 'lines':
          return Array.from(
            { length: b.count },
            () =>
              new d.Paragraph({
                spacing: { before: 280 },
                border: { bottom: { style: d.BorderStyle.SINGLE, size: 4, color: hex(c.muted), space: 1 } },
                children: [],
              }),
          )
        case 'table':
          return [
            new d.Table({
              width: { size: 100, type: d.WidthType.PERCENTAGE },
              rows: b.rows.map(
                (r, ri) =>
                  new d.TableRow({
                    children: r.map(
                      (cell) =>
                        new d.TableCell({
                          shading: b.header && ri === 0 ? { type: d.ShadingType.CLEAR, fill: hex(c.primaryTint), color: 'auto' } : undefined,
                          children: [para(cell, { bold: b.header && ri === 0 })],
                        }),
                    ),
                  }),
              ),
            }),
            para(''),
          ]
        case 'chart':
          // Word gets the numbers as a table (with a text bar), which prints clearly anywhere.
          return [
            para(b.title, { bold: true, color: hex(c.primary) }),
            new d.Table({
              width: { size: 100, type: d.WidthType.PERCENTAGE },
              rows: b.labels.map(
                (l, i) =>
                  new d.TableRow({
                    children: [
                      new d.TableCell({ children: [para(l)] }),
                      new d.TableCell({ children: [para(`${'█'.repeat(Math.round((b.values[i] ?? 0) / 10))} ${Math.round(b.values[i] ?? 0)}%`, { color: hex(c.primary) })] }),
                    ],
                  }),
              ),
            }),
            para(''),
          ]
        default:
          return []
      }
    })

  const children = [
    new d.Paragraph({
      spacing: { after: 80 },
      children: [new d.TextRun({ text: sheet.title, bold: true, size: 44, color: hex(c.primary), font: headingFont })],
    }),
    ...(sheet.subtitle ? [para(sheet.subtitle, { color: hex(c.muted) })] : []),
    ...sheet.sections.flatMap((s, i) => [
      new d.Paragraph({
        spacing: { before: 280, after: 120 },
        keepNext: true,
        border:
          theme.headings === 'underline'
            ? { bottom: { style: d.BorderStyle.SINGLE, size: 12, color: hex(c.accent), space: 2 } }
            : undefined,
        children: [
          ...(theme.headings === 'numbered-dot'
            ? [
                new d.TextRun({
                  text: ` ${i + 1} `,
                  bold: true,
                  color: hex(c.surface),
                  shading: { type: d.ShadingType.CLEAR, fill: hex(c.accent), color: 'auto' },
                  font: headingFont,
                  size: 28,
                }),
                new d.TextRun({ text: '  ', size: 28 }),
              ]
            : []),
          new d.TextRun({ text: s.heading, bold: true, color: hex(c.primary), font: headingFont, size: 30 }),
        ],
      }),
      ...blocks(s.blocks),
    ]),
  ]

  const doc = new d.Document({
    creator: 'Staffroom',
    title: sheet.title,
    styles: { default: { document: { run: { font: body, size: 24 } } } },
    sections: [{ properties: {}, children }],
  })
  return d.Packer.toBlob(doc)
}
