import type { AiProvider } from '../data/types'

export interface ProviderPreset {
  preset: string
  name: string
  baseUrl: string
  model: string
  keyUrl?: string
  steps: string[]
  needsKey: boolean
}

/**
 * Ready-made OpenAI-compatible services. Model names change over time, so they can be edited.
 * Calls go straight from the browser, so the service has to allow it (CORS); use "Test" to check.
 */
export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    preset: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-flash',
    keyUrl: 'https://aistudio.google.com/apikey',
    needsKey: true,
    steps: ['Open Google AI Studio (link below) and sign in with a Google account.', 'Click “Create API key”.', 'Copy the key and paste it here.'],
  },
  {
    preset: 'groq',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    keyUrl: 'https://console.groq.com/keys',
    needsKey: true,
    steps: ['Open the Groq console (link below) and make a free account.', 'Click “Create API Key”.', 'Copy the key and paste it here.'],
  },
  {
    preset: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'meta-llama/llama-3.3-70b-instruct:free',
    keyUrl: 'https://openrouter.ai/keys',
    needsKey: true,
    steps: ['Open OpenRouter (link below) and make a free account.', 'Click “Create Key”.', 'Copy the key and paste it here. Models ending in “:free” cost nothing.'],
  },
  {
    preset: 'custom',
    name: 'Custom',
    baseUrl: 'http://localhost:3000/v1',
    model: '',
    needsKey: false,
    steps: [
      'For a service on your own computer (like freellmapi) or any OpenAI-compatible service.',
      'Enter its address (ending in /v1) and model name.',
      'A service on “localhost” may only work on that computer, and some browsers block it from a website.',
    ],
  },
]

export function newProviderFromPreset(p: ProviderPreset, priority: number): AiProvider {
  return {
    id: crypto.randomUUID(),
    name: p.name,
    baseUrl: p.baseUrl,
    apiKey: '',
    model: p.model,
    enabled: true,
    priority,
    preset: p.preset,
  }
}

export function isUsable(p: AiProvider): boolean {
  const preset = PROVIDER_PRESETS.find((x) => x.preset === p.preset)
  return p.enabled && Boolean(p.baseUrl && p.model) && (Boolean(p.apiKey) || preset?.needsKey === false)
}
