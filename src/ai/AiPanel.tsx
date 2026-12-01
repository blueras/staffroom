import { useEffect, useState } from 'react'
import type { AiProvider } from '../data/types'
import ui from '../ui/controls.module.css'
import { askAi, useAiStore } from './aiStore'
import { newProviderFromPreset, PROVIDER_PRESETS } from './providers'
import styles from './AiPanel.module.css'

/** Add AI services, paste keys, set the order, test them. Keys stay on this device. */
export function AiPanel() {
  const { providers, load, save, remove, removeAllKeys, move } = useAiStore()
  const [adding, setAdding] = useState(PROVIDER_PRESETS[0].preset)
  useEffect(() => {
    void load()
  }, [load])

  const preset = PROVIDER_PRESETS.find((p) => p.preset === adding)!

  return (
    <div className={ui.card}>
      <h2 className={ui.cardHeading}>AI helpers</h2>
      <p className={ui.muted}>
        Optional. With a free key, Staffroom can draft things for you (always labelled “AI draft” for you to check). Only
        the topic and subject text is sent: never names, class codes, notes or your timetable. Keys stay on this device
        and are never backed up.
      </p>

      {providers.length > 0 && (
        <ol className={styles.list}>
          {providers.map((p, i) => (
            <ProviderRow
              key={p.id}
              p={p}
              first={i === 0}
              last={i === providers.length - 1}
              onSave={save}
              onRemove={() => void remove(p.id)}
              onMove={(by) => void move(p.id, by)}
            />
          ))}
        </ol>
      )}
      {providers.length > 1 && <p className={ui.hint}>Staffroom tries them in this order. If one is busy, it uses the next.</p>}

      <div className={styles.add}>
        <label className={ui.field}>
          <span>Add an AI service</span>
          <select value={adding} onChange={(e) => setAdding(e.target.value)}>
            {PROVIDER_PRESETS.map((p) => (
              <option key={p.preset} value={p.preset}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <details className={styles.guide}>
          <summary>Show me how to get a free key</summary>
          <ol>
            {preset.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {preset.keyUrl && (
            <a href={preset.keyUrl} target="_blank" rel="noreferrer">
              Open {preset.name} keys page<span className={ui.visuallyHidden}> (opens in a new tab)</span>
            </a>
          )}
        </details>
        <button
          type="button"
          className={ui.secondary}
          onClick={() => void save(newProviderFromPreset(preset, providers.length + 1))}
        >
          Add {preset.name}
        </button>
      </div>

      {providers.some((p) => p.apiKey) && (
        <div className={ui.row}>
          <button
            type="button"
            className={ui.danger}
            onClick={() => {
              if (window.confirm('Remove all AI keys from this device?')) void removeAllKeys()
            }}
          >
            Remove all keys
          </button>
        </div>
      )}
    </div>
  )
}

function ProviderRow({
  p,
  first,
  last,
  onSave,
  onRemove,
  onMove,
}: {
  p: AiProvider
  first: boolean
  last: boolean
  onSave: (p: AiProvider) => Promise<void>
  onRemove: () => void
  onMove: (by: -1 | 1) => void
}) {
  const [draft, setDraft] = useState(p)
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const dirty = JSON.stringify(draft) !== JSON.stringify(p)

  async function test() {
    await onSave(draft)
    setStatus({ ok: true, text: 'Testing…' })
    try {
      const r = await askAi<{ ok: boolean }>(
        {
          task: 'test',
          input: { topic: `connection test ${Date.now()}` },
          schema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] },
          instructions: 'This is a connection test. Reply with {"ok": true}.',
        },
        { providers: async () => [{ ...draft, enabled: true, priority: 0 }] },
      )
      setStatus({ ok: true, text: `✓ Working (${r.provider}).` })
    } catch (e) {
      setStatus({
        ok: false,
        text: `! Didn’t work. Check the key and model name. If it still fails, this service may block requests from websites. ${(e as Error).message}`,
      })
    }
  }

  return (
    <li className={styles.row}>
      <div className={styles.rowHead}>
        <strong>{p.name}</strong>
        <label className={ui.check}>
          <input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} />
          On
        </label>
        <button type="button" className={ui.quiet} aria-label={`Move ${p.name} up`} disabled={first} onClick={() => onMove(-1)}>
          ↑
        </button>
        <button type="button" className={ui.quiet} aria-label={`Move ${p.name} down`} disabled={last} onClick={() => onMove(1)}>
          ↓
        </button>
      </div>
      <div className={styles.fields}>
        <label className={ui.field}>
          <span>Key</span>
          <input
            type="password"
            autoComplete="off"
            value={draft.apiKey}
            placeholder={p.preset === 'custom' ? 'Not needed for some services' : 'Paste your key'}
            onChange={(e) => setDraft({ ...draft, apiKey: e.target.value.trim() })}
          />
        </label>
        <label className={ui.field}>
          <span>Model</span>
          <input value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value.trim() })} />
        </label>
        <label className={ui.field}>
          <span>Address</span>
          <input value={draft.baseUrl} onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value.trim() })} />
        </label>
      </div>
      <div className={ui.row}>
        <button type="button" className={ui.primary} disabled={!dirty} onClick={() => void onSave(draft).then(() => setStatus({ ok: true, text: '✓ Saved.' }))}>
          Save
        </button>
        <button type="button" className={ui.secondary} onClick={() => void test()}>
          Test
        </button>
        <button type="button" className={ui.quiet} onClick={onRemove}>
          Remove
        </button>
      </div>
      {status && <p className={status.ok ? ui.ok : ui.issue}>{status.text}</p>}
    </li>
  )
}
