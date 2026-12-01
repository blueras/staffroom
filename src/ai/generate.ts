import { db } from '../data/db'
import type { AiProvider } from '../data/types'
import { isUsable } from './providers'
import { sanitiseForAI, type AiTask, type SanitiseContext } from './sanitise'
import { describeSchema, parseJsonReply, validate, type Schema } from './schema'

export type AiErrorKind = 'offline' | 'no-provider' | 'all-failed'

export class AiError extends Error {
  constructor(
    public kind: AiErrorKind,
    message: string,
  ) {
    super(message)
  }
}

export const NEEDS_AI_MESSAGE = 'Needs internet and an AI key. Add a free key in Settings → AI helpers.'

export interface GenerateRequest {
  task: AiTask
  /** Raw input: it is ALWAYS passed through sanitiseForAI before anything leaves the device. */
  input: Record<string, unknown>
  schema: Schema
  /** What to do, in plain words. Must not contain personal data (it's written by us, not the user). */
  instructions: string
}

export interface Draft<T> {
  value: T
  provider: string
  cached: boolean
  removed: string[]
}

export interface GenerateDeps {
  fetch: typeof fetch
  providers: () => Promise<AiProvider[]>
  context: () => SanitiseContext
  timeoutMs: number
  online: () => boolean
}

const SYSTEM = [
  'You are a helpful assistant for a UK secondary school teacher.',
  'Write in British English. Keep content accurate, age-appropriate and inclusive, in plain language.',
  'Never invent exam board specification references or codes. Never include names of real pupils.',
  'Reply with JSON only, matching the schema you are given.',
].join(' ')

async function hashKey(task: string, input: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(input))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return `${task}:${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`
}

async function callProvider(p: AiProvider, messages: { role: string; content: string }[], deps: GenerateDeps): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), deps.timeoutMs)
  try {
    const res = await deps.fetch(`${p.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(p.apiKey ? { Authorization: `Bearer ${p.apiKey}` } : {}),
      },
      body: JSON.stringify({ model: p.model, messages, temperature: 0.4, response_format: { type: 'json_object' } }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
    const content = data.choices?.[0]?.message?.content
    if (!content) throw new Error('empty reply')
    return content
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Asks the first working AI service for a draft. Falls back to the next on 429, timeouts or errors;
 * checks the JSON against the schema and asks once more if it's wrong. Answers are cached.
 */
export async function generate<T>(req: GenerateRequest, deps: GenerateDeps): Promise<Draft<T>> {
  const { input, removed } = sanitiseForAI(req.task, req.input, deps.context())
  const key = await hashKey(req.task, { input, i: req.instructions })
  const hit = await db.aiCache.get(key)
  if (hit) return { value: hit.value as T, provider: 'saved answer', cached: true, removed }

  if (!deps.online()) throw new AiError('offline', NEEDS_AI_MESSAGE)
  const providers = (await deps.providers()).filter(isUsable).sort((a, b) => a.priority - b.priority)
  if (!providers.length) throw new AiError('no-provider', NEEDS_AI_MESSAGE)

  const messages = [
    { role: 'system', content: SYSTEM },
    {
      role: 'user',
      content: `${req.instructions}\n\nInput (JSON): ${JSON.stringify(input)}\n\nReply with JSON matching this schema: ${describeSchema(req.schema)}`,
    },
  ]

  for (const p of providers) {
    for (let attempt = 0; attempt < 2; attempt++) {
      let reply: string
      try {
        reply = await callProvider(p, messages, deps)
      } catch {
        break // 429, timeout, network or CORS error: try the next service.
      }
      try {
        const value = parseJsonReply(reply)
        if (validate(req.schema, value).length === 0) {
          await db.aiCache.put({ key, value, createdAt: new Date().toISOString() })
          return { value: value as T, provider: p.name, cached: false, removed }
        }
      } catch {
        // Not JSON: fall through and ask once more.
      }
    }
  }
  throw new AiError('all-failed', 'None of your AI services answered properly. Check your keys in Settings → AI helpers, or try again later.')
}
