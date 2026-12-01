/** A tiny JSON shape checker, so AI answers are checked before we use them (no extra dependency). */
export type Schema =
  | { type: 'string'; maxLength?: number }
  | { type: 'number' }
  | { type: 'boolean' }
  | { type: 'array'; items: Schema; minItems?: number; maxItems?: number }
  | { type: 'object'; properties: Record<string, Schema>; required?: string[] }

export function validate(schema: Schema, value: unknown, path = 'answer'): string[] {
  switch (schema.type) {
    case 'string':
      if (typeof value !== 'string') return [`${path} should be text`]
      return schema.maxLength && value.length > schema.maxLength ? [`${path} is too long`] : []
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) ? [] : [`${path} should be a number`]
    case 'boolean':
      return typeof value === 'boolean' ? [] : [`${path} should be true or false`]
    case 'array': {
      if (!Array.isArray(value)) return [`${path} should be a list`]
      const errs: string[] = []
      if (schema.minItems && value.length < schema.minItems) errs.push(`${path} needs at least ${schema.minItems} items`)
      if (schema.maxItems && value.length > schema.maxItems) errs.push(`${path} has too many items`)
      value.forEach((v, i) => errs.push(...validate(schema.items, v, `${path}[${i}]`)))
      return errs
    }
    case 'object': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return [`${path} should be an object`]
      const v = value as Record<string, unknown>
      const errs: string[] = []
      for (const r of schema.required ?? []) if (!(r in v)) errs.push(`${path}.${r} is missing`)
      for (const [k, s] of Object.entries(schema.properties)) if (k in v) errs.push(...validate(s, v[k], `${path}.${k}`))
      return errs
    }
  }
}

/** A plain description of the schema for the prompt. */
export function describeSchema(schema: Schema): string {
  return JSON.stringify(schema)
}

/** Pulls JSON out of a reply, allowing for ```json fences. */
export function parseJsonReply(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)
  const body = (fenced ? fenced[1] : text).trim()
  const start = body.search(/[[{]/)
  return JSON.parse(start > 0 ? body.slice(start) : body)
}
