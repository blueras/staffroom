/** "What's new" entries shown on Today after an update. Newest first. Plain, short, British English. */
export const CHANGELOG: { version: string; items: string[] }[] = [
  {
    version: '0.11.0',
    items: [
      'Curriculum: one place for your specs. See what each class has been taught, your resources for each spec point, and make what’s missing.',
      'Scheme of work: group spec points into half terms; the Planner suggests what’s next.',
      'Assessments: map each question to spec points and skills, add class results (class averages only), and see charts, gaps and strategies.',
      'Meeting report: a class-level summary as PowerPoint, Word or PDF in one click.',
      'Search anything with Ctrl+K, and a tidier sidebar.',
    ],
  },
  {
    version: '0.10.0',
    items: [
      'Two-week timetables: call them Week 1/2, A/B or your own names, say which week it is now, fill in either week first, and copy one week to the other.',
      'Specifications: add any exam board spec from its PDF, Word file or pasted text.',
      'Create from spec: lessons, worksheets, quizzes, starters, homework and knowledge organisers for the spec points you choose, with easy-language and stretch versions.',
      'Link spec points to classes and lessons.',
    ],
  },
  {
    version: '0.9.0',
    items: [
      'Emergency lesson: a no-tech plan in seconds, even offline.',
      'Whole-class feedback slides and sheets.',
      'Morning brief and end-of-day wrap-up on school days.',
      'Library: import your PowerPoints, Word files and PDFs, even a whole folder.',
      'Presenter mode with a pupil view and board tools.',
      'Export to PowerPoint, Word and PDF in your theme.',
      'Optional AI helpers with free keys.',
    ],
  },
  {
    version: '0.4.0',
    items: [
      'Today page: your lessons, duties, to-dos and what’s coming up, all in one place.',
      'Planner, Timetable and School calendar, with Week A/B, holidays, INSET days and bank holidays.',
      'Backups to your OneDrive folder, with one-click restore.',
      'A setup guide for new users.',
    ],
  },
  { version: '0.3.0', items: ['Themes: 18 looks, 26 fonts and your own custom themes.'] },
  { version: '0.2.0', items: ['Settings that stay saved on your device.'] },
]

export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0)
    if (d) return Math.sign(d)
  }
  return 0
}

export function newSince(lastSeen: string) {
  if (!lastSeen) return CHANGELOG.slice(0, 1)
  return CHANGELOG.filter((e) => compareVersions(e.version, lastSeen) > 0)
}
