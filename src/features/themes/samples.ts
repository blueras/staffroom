import type { Sheet, Slide } from '../../data/content'

/** Neutral sample content for theme previews (no curriculum claims). */
export const SAMPLE_SLIDE: Slide = {
  title: 'Today’s big question',
  blocks: [
    { type: 'callout', text: 'Think: what makes a good explanation?' },
    { type: 'bullets', items: ['Talk to your partner for 2 minutes', 'Write one idea on your mini-whiteboard', 'Be ready to share'] },
  ],
  reveal: 'Clear, short, and uses the key words.',
}

export const SAMPLE_SHEET: Sheet = {
  title: 'Sample worksheet',
  subtitle: 'Name: ____________   Date: ________',
  sections: [
    { heading: 'Do now', blocks: [{ type: 'numbered', items: ['Write down three key words from last lesson.', 'Explain one of them in a sentence.'] }, { type: 'lines', count: 2 }] },
    { heading: 'Main task', blocks: [{ type: 'callout', text: 'Work in pairs. You have 15 minutes.' }, { type: 'table', header: true, rows: [['Key word', 'What it means'], ['', ''], ['', '']] }] },
  ],
}
