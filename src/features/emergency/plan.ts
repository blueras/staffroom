import type { Block, MadeContent, Sheet, SheetSection, Slide } from '../../data/content'

/** What AI can add when online (all optional). */
export interface AiExtras {
  keywords?: string[]
  doNowQuestions?: string[]
  definitions?: { term: string; definition: string }[]
  quizQuestions?: { question: string; answer: string }[]
  bigQuestion?: string
}

export interface EmergencyInput {
  topic: string
  keywords: string[]
  minutes: number
  className?: string
  /** Picks different activities from the bank. */
  variant: number
  ai?: AiExtras
}

interface Stage {
  name: string
  minutes: number
  teacher: string[]
  pupils: Block[]
  board?: string
}

const OWN = 'a key word of your own'

/** Splits a lesson into do-now, set-up, main, share and plenary, adding up exactly. */
export function timings(minutes: number): [number, number, number, number, number] {
  const m = Math.max(30, Math.min(120, Math.round(minutes / 5) * 5))
  const scale = (x: number) => Math.max(5, Math.round((x * m) / 60 / 5) * 5)
  const doNow = scale(10)
  const setUp = 5
  const share = scale(10)
  const plenary = scale(10)
  return [doNow, setUp, m - doNow - setUp - share - plenary, share, plenary]
}

/** Guesses key words from the topic if none were given (the teacher should add better ones). */
export function keywordsFrom(topic: string, given: string[]): string[] {
  const cleaned = given.map((k) => k.trim()).filter(Boolean)
  if (cleaned.length) return [...new Set(cleaned)]
  const stop = new Set(['and', 'the', 'for', 'with', 'from', 'into', 'about', 'lesson', 'intro', 'introduction', 'part'])
  return [...new Set(topic.split(/[^A-Za-z0-9'-]+/).filter((w) => w.length > 3 && !stop.has(w.toLowerCase())))]
}

const pad = (list: string[], n: number) => [...list.slice(0, n), ...Array.from({ length: Math.max(0, n - list.length) }, () => OWN)]

function doNowStage(i: EmergencyInput, kw: string[], minutes: number): Stage {
  if (i.ai?.doNowQuestions?.length) {
    return {
      name: 'Do now: quick questions',
      minutes,
      teacher: ['Write the questions on the board before pupils come in.', 'Pupils answer on paper, in silence, on their own.', 'Go through the answers together at the end.'],
      pupils: [{ type: 'numbered', items: i.ai.doNowQuestions }],
    }
  }
  if (i.variant % 2 === 0) {
    return {
      name: 'Do now: 5-4-3-2-1 recall',
      minutes,
      teacher: ['Write the 5-4-3-2-1 prompts on the board.', 'Pupils work on their own, in silence, on paper.', 'Take a few answers for each number.'],
      pupils: [
        {
          type: 'numbered',
          items: [
            `5 key words about ${i.topic}`,
            '4 facts you already know',
            '3 questions you could ask about it',
            '2 links to something you learned before',
            '1 sentence that sums it up',
          ],
        },
      ],
      board: `5-4-3-2-1: ${i.topic}`,
    }
  }
  const sets = [pad(kw, 4), pad(kw.slice(4), 4)].filter((s) => s.some((w) => w !== OWN))
  return {
    name: 'Do now: odd one out',
    minutes,
    teacher: ['Write each set of four words on the board.', 'Pupils pick the odd one out and write why.', 'There can be more than one right answer: the reason is what counts.'],
    pupils: (sets.length ? sets : [pad([], 4)]).map((s, n) => ({ type: 'paragraph' as const, text: `Set ${n + 1}: ${s.join(' · ')}` })),
  }
}

function mainStage(i: EmergencyInput, kw: string[], minutes: number): Stage {
  const kind = ['card-sort', 'diamond-9', 'quiz-quiz-trade'][i.variant % 3]
  if (kind === 'card-sort') {
    const defs = i.ai?.definitions?.length ? i.ai.definitions : null
    return {
      name: 'Main task: card sort (pairs)',
      minutes,
      teacher: [
        'Pupils work in pairs. Give each pair a sheet of paper to tear or fold into 12 small cards.',
        defs
          ? 'Write the key words on the board. Read out the definitions, in a jumbled order, for pupils to write on cards.'
          : 'Write the key words on the board. Pupils write one word per card, then write their own definition card for each.',
        'Pairs match words to definitions, then sort the words into groups they choose and name each group.',
        'Pairs join another pair to compare and explain their groups.',
      ],
      pupils: [
        { type: 'callout', text: 'Make the cards, match them, then sort them into groups. Be ready to explain your groups.' },
        defs
          ? { type: 'table', header: true, rows: [['Key word', 'Meaning'], ...defs.map((d) => [d.term, d.definition])] }
          : { type: 'bullets', items: pad(kw, 8) },
      ],
    }
  }
  if (kind === 'diamond-9') {
    return {
      name: 'Main task: diamond 9 (pairs)',
      minutes,
      teacher: [
        'Pupils work in pairs. Write nine items on the board (key words, ideas or statements).',
        'Pairs copy them onto paper in a diamond: most important at the top, least important at the bottom.',
        'Pairs write a sentence explaining their top and bottom choices.',
        'Join another pair: what did you agree on, and what not?',
      ],
      pupils: [
        { type: 'callout', text: `Rank these from most to least important for understanding ${i.topic}. Explain your top and bottom choices.` },
        { type: 'bullets', items: pad(kw, 9) },
        { type: 'table', rows: [['', '1', ''], ['2', '', '3'], ['4', '5', '6'], ['7', '', '8'], ['', '9', '']] },
      ],
    }
  }
  const qs = i.ai?.quizQuestions?.length ? i.ai.quizQuestions : null
  return {
    name: 'Main task: quiz-quiz-trade',
    minutes,
    teacher: [
      qs
        ? 'Read out or write up the questions below. Each pupil copies two onto a card, with the answer on the back.'
        : `Each pupil writes two questions about ${i.topic} on a card, with the answers on the back. Check a few first.`,
      'Pupils stand, find a partner, quiz each other, help if stuck, then swap cards and find a new partner.',
      'Call “freeze” every few minutes. After about five swaps, pupils sit and write the hardest question they met.',
    ],
    pupils: [
      { type: 'callout', text: 'Quiz your partner, help them if they’re stuck, swap cards, find someone new.' },
      qs
        ? { type: 'numbered', items: qs.map((q) => `${q.question} (Answer: ${q.answer})`) }
        : { type: 'bullets', items: [`Use these words in your questions: ${pad(kw, 6).filter((w) => w !== OWN).join(', ') || i.topic}`] },
    ],
  }
}

function plenaryStage(i: EmergencyInput, kw: string[], minutes: number): Stage {
  const big = i.ai?.bigQuestion ?? `What is the most important thing to understand about ${i.topic}, and why?`
  if (i.variant % 2 === 0) {
    return {
      name: 'Plenary: think-pair-share',
      minutes,
      teacher: ['Write the big question on the board.', 'Think (1 minute, silent), pair (2 minutes), then share with the class.', 'Pick a few pairs to share; ask others to build on their answers.'],
      pupils: [{ type: 'callout', text: big }],
    }
  }
  const words = pad(kw, 3).filter((w) => w !== OWN)
  return {
    name: 'Plenary: exit ticket',
    minutes,
    teacher: ['Pupils answer on a slip of paper and hand it to you as they leave.', 'Use the slips to plan next lesson.'],
    pupils: [
      {
        type: 'numbered',
        items: [
          words.length ? `Write one sentence about ${i.topic} using: ${words.join(', ')}.` : `Write one sentence that sums up ${i.topic}.`,
          'Write one thing you are still not sure about.',
        ],
      },
    ],
  }
}

/** Builds the whole no-tech plan. Works with no internet; AI extras just make it better. */
export function buildEmergencyLesson(i: EmergencyInput): MadeContent {
  const topic = i.topic.trim() || 'today’s topic'
  const input = { ...i, topic }
  const kw = i.ai?.keywords?.length ? i.ai.keywords : keywordsFrom(topic, i.keywords)
  const [tDo, tSet, tMain, tShare, tPlen] = timings(i.minutes)
  const doNow = doNowStage(input, kw, tDo)
  const main = mainStage(input, kw, tMain)
  const plenary = plenaryStage(input, kw, tPlen)

  const stages: Stage[] = [
    doNow,
    {
      name: 'Set up the main task',
      minutes: tSet,
      teacher: ['Put pupils into pairs (or threes).', 'Explain the main task and model the first step on the board.', 'Check understanding: ask two pupils to repeat the instructions.'],
      pupils: [{ type: 'paragraph', text: 'Listen for the instructions. You’ll work in pairs.' }],
    },
    main,
    {
      name: 'Share',
      minutes: tShare,
      teacher: ['Ask three or four pairs to share one thing they decided and why.', 'Write the best ideas on the board.', 'Correct any misunderstandings you heard while going round.'],
      pupils: [{ type: 'paragraph', text: 'Be ready to share one thing you decided, and why.' }],
    },
    plenary,
  ]

  const timeline: string[][] = [['Time', 'What happens']]
  let at = 0
  for (const s of stages) {
    timeline.push([`${at}–${at + s.minutes} min`, s.name])
    at += s.minutes
  }

  const sections: SheetSection[] = [
    {
      heading: 'Before you start',
      blocks: [
        { type: 'bullets', items: ['No computers or projector needed.', 'You need: paper and pens for every pupil.', `Write the topic on the board: ${topic}.`] },
        ...(kw.length ? [{ type: 'paragraph' as const, text: `Key words for the board: ${kw.join(', ')}.` }] : [{ type: 'callout' as const, text: 'Add a few key words for this topic to make the activities stronger.' }]),
        { type: 'table', header: true, rows: timeline },
      ],
    },
    ...stages.map((s) => ({
      heading: `${s.name} (${s.minutes} min)`,
      blocks: [
        { type: 'bullets' as const, items: s.teacher },
        { type: 'paragraph' as const, text: 'For pupils:' },
        ...s.pupils,
      ],
    })),
  ]

  const sheet: Sheet = {
    title: `Emergency lesson: ${topic}`,
    subtitle: [i.className, `${at} minutes`, 'no tech needed'].filter(Boolean).join(' · '),
    sections,
  }

  const slides: Slide[] = stages
    .filter((s) => s.name !== 'Set up the main task')
    .map((s) => ({
      title: s.name.replace(/^(Do now|Main task|Plenary): /, ''),
      blocks: [{ type: 'paragraph', text: `${s.minutes} minutes` }, ...s.pupils],
      notes: s.teacher.join('\n'),
    }))
  slides.unshift({ title: topic, blocks: kw.length ? [{ type: 'paragraph', text: `Key words: ${kw.join(', ')}` }] : [], notes: 'Emergency lesson. Paper and pens only.' })

  return { kind: 'made', sheet, slides, input: { ...i, ai: i.ai } }
}
