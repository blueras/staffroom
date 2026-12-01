import { sanitiseForAI } from './sanitise'

const ctx = { classCodes: ['10D', '12CS'], personalWords: ['Sam'] }

describe('sanitiseForAI', () => {
  it('only lets allowed fields through for each task', () => {
    const r = sanitiseForAI(
      'emergency-lesson',
      { topic: 'Binary', keywords: ['bit'], classCode: '10D', notes: 'private', timetable: 'Mon P1' },
      ctx,
    )
    expect(r.input).toEqual({ topic: 'Binary', keywords: ['bit'] })
    expect(r.removed.join()).toContain('classCode')
    expect(r.removed.join()).toContain('notes')
  })

  it('removes class codes and the user’s name from text', () => {
    const r = sanitiseForAI('feedback', { topic: 'Sam’s 10D lesson on loops for 12cs', mistakes: ['10D forgot indentation'] }, ctx)
    expect(r.input.topic).toBe('’s lesson on loops for')
    expect(r.input.mistakes).toEqual(['forgot indentation'])
    expect(r.removed).toEqual(expect.arrayContaining(['class codes', 'your name']))
  })

  it('keeps ordinary subject words that only look a bit like codes', () => {
    const r = sanitiseForAI('emergency-lesson', { topic: '3D printing and 10Dx sizes' }, ctx)
    expect(r.input.topic).toBe('3D printing and 10Dx sizes')
  })

  it('removes emails, links and phone numbers', () => {
    const r = sanitiseForAI(
      'emergency-lesson',
      { topic: 'Networks (email me at sam.jones@school.org.uk or 01632 960 123, see https://example.com/x)' },
      ctx,
    )
    expect(r.input.topic).not.toMatch(/@|https|960/)
    expect(r.removed).toEqual(expect.arrayContaining(['email addresses', 'web links', 'phone numbers']))
  })

  it('limits length and list size', () => {
    const r = sanitiseForAI('feedback', { topic: 'x'.repeat(1000), strengths: Array.from({ length: 50 }, (_, i) => `s${i}`) }, ctx)
    expect((r.input.topic as string).length).toBe(400)
    expect(r.input.strengths).toHaveLength(20)
  })

  it('drops empty values and anything that is not text, a number or a list of text', () => {
    const r = sanitiseForAI('emergency-lesson', { topic: '10D', keywords: [{ evil: true }, 5], lessonMinutes: 60 }, ctx)
    expect(r.input).toEqual({ lessonMinutes: 60 })
  })
})
