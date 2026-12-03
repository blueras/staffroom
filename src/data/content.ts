/**
 * The shared shape of everything Staffroom makes: slides and printable sheets.
 * Exports (PowerPoint, Word, PDF), on-screen previews and presenter mode all read this.
 */
export type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'bullets'; items: string[] }
  | { type: 'numbered'; items: string[] }
  | { type: 'lines'; count: number }
  | { type: 'table'; rows: string[][]; header?: boolean }
  | { type: 'callout'; text: string }
  /** Horizontal bar chart of percentages (0–100). Labels always show the value too. */
  | { type: 'chart'; title: string; labels: string[]; values: number[] }

export interface Slide {
  title: string
  blocks: Block[]
  /** Teacher-only notes. Never shown on the board. */
  notes?: string
  /** Hidden on the board until "Reveal" is pressed. */
  reveal?: string
}

export interface SheetSection {
  heading: string
  blocks: Block[]
}

export interface Sheet {
  title: string
  subtitle?: string
  sections: SheetSection[]
}

/** What generated resources store in `resource.content`. */
export interface MadeContent {
  kind: 'made'
  slides?: Slide[]
  sheet?: Sheet
  /** Extra data a feature needs to reopen its editor (e.g. the feedback form). */
  input?: unknown
}

/** What imported files store in `resource.content`. */
export interface ImportedContent {
  kind: 'imported'
  fileId: string
  thumbnailFileId?: string
  /** Text per slide or page. */
  pages: string[]
  hash: string
  folderPath?: string
}

export type ResourceContent = MadeContent | ImportedContent

export function blockText(b: Block): string {
  switch (b.type) {
    case 'paragraph':
    case 'callout':
      return b.text
    case 'bullets':
    case 'numbered':
      return b.items.join('\n')
    case 'table':
      return b.rows.map((r) => r.join(' | ')).join('\n')
    case 'chart':
      return [b.title, ...b.labels.map((l, i) => `${l}: ${b.values[i]}%`)].join('\n')
    default:
      return ''
  }
}
