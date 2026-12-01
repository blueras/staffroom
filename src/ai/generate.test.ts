import { db } from '../data/db'
import type { AiProvider } from '../data/types'
import { AiError, generate, type GenerateDeps } from './generate'
import type { Schema } from './schema'

const schema: Schema = { type: 'object', properties: { ideas: { type: 'array', items: { type: 'string' }, minItems: 1 } }, required: ['ideas'] }
const provider = (name: string, priority: number, extra: Partial<AiProvider> = {}): AiProvider => ({
  id: name,
  name,
  baseUrl: `https://${name}.example/v1`,
  apiKey: `key-${name}`,
  model: 'm',
  enabled: true,
  priority,
  ...extra,
})
const reply = (content: string, status = 200) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status })

function deps(fetchImpl: (url: string, init: RequestInit) => Promise<Response>, providers: AiProvider[], online = true): GenerateDeps {
  return {
    fetch: fetchImpl as typeof fetch,
    providers: async () => providers,
    context: () => ({ classCodes: ['10D'], personalWords: ['Sam'] }),
    timeoutMs: 50,
    online: () => online,
  }
}

const req = { task: 'emergency-lesson' as const, input: { topic: 'Binary for 10D', notes: 'secret' }, schema, instructions: 'Give ideas.' }

describe('generate', () => {
  beforeEach(() => db.aiCache.clear())

  it('falls back to the next service on a 429, and says who answered', async () => {
    const calls: string[] = []
    const d = deps(async (url) => {
      calls.push(url)
      return url.includes('first') ? new Response('slow down', { status: 429 }) : reply('{"ideas":["a"]}')
    }, [provider('second', 2), provider('first', 1)])
    const draft = await generate<{ ideas: string[] }>(req, d)
    expect(calls).toEqual(['https://first.example/v1/chat/completions', 'https://second.example/v1/chat/completions'])
    expect(draft.provider).toBe('second')
    expect(draft.value.ideas).toEqual(['a'])
  })

  it('falls back on a timeout', async () => {
    const d = deps(
      (url, init) =>
        url.includes('slow')
          ? new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))))
          : Promise.resolve(reply('{"ideas":["b"]}')),
      [provider('slow', 1), provider('fast', 2)],
    )
    expect((await generate<{ ideas: string[] }>(req, d)).provider).toBe('fast')
  })

  it('only ever sends sanitised input, with the key in the header', async () => {
    let sent = ''
    let auth = ''
    const d = deps(async (_url, init) => {
      sent = String(init.body)
      auth = String((init.headers as Record<string, string>).Authorization)
      return reply('{"ideas":["c"]}')
    }, [provider('one', 1)])
    const draft = await generate(req, d)
    expect(sent).not.toContain('10D')
    expect(sent).not.toContain('secret')
    expect(sent).toContain('Binary')
    expect(auth).toBe('Bearer key-one')
    expect(draft.removed.join()).toContain('notes')
  })

  it('asks once more when the answer is not valid, then moves on', async () => {
    let n = 0
    const d = deps(async (url) => {
      n++
      if (url.includes('bad')) return reply('not json at all')
      return reply('```json\n{"ideas":["fixed"]}\n```')
    }, [provider('bad', 1), provider('good', 2)])
    const draft = await generate<{ ideas: string[] }>(req, d)
    expect(n).toBe(3)
    expect(draft.value.ideas).toEqual(['fixed'])
  })

  it('uses the cache for the same request', async () => {
    let n = 0
    const d = deps(async () => {
      n++
      return reply('{"ideas":["d"]}')
    }, [provider('one', 1)])
    await generate(req, d)
    const again = await generate(req, d)
    expect(n).toBe(1)
    expect(again.cached).toBe(true)
  })

  it('gives the friendly message when offline or with no keys', async () => {
    await expect(generate(req, deps(async () => reply('{}'), [provider('one', 1)], false))).rejects.toMatchObject({
      kind: 'offline',
      message: expect.stringContaining('Needs internet and an AI key'),
    })
    await expect(generate(req, deps(async () => reply('{}'), [provider('nokey', 1, { apiKey: '' })]))).rejects.toBeInstanceOf(AiError)
  })

  it('reports when every service fails', async () => {
    const d = deps(async () => new Response('down', { status: 500 }), [provider('a', 1), provider('b', 2)])
    await expect(generate(req, d)).rejects.toMatchObject({ kind: 'all-failed' })
  })
})
