import type { CanvasSnapshot, PipelineContext, ValidationResult } from '@veltrixsecops/app-sdk'

// --- SailPoint ISC Account Correlation Config constraints --------------------

export const MAX_NAME_LENGTH = 128

export interface CorrelationConfigSpec {
  sourceId: string
  itemId?: string
  name: string
  /** raw JSON for the `attributes` array (correlation attribute assignments). */
  attributesRaw: string
}

/** A correlation config as returned by GET /v2026/sources/{id}/correlation-config. */
export interface LiveCorrelationConfig {
  id?: string
  name?: string
  attributeAssignments?: unknown[] | null
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : ''
}

export function parseJsonArray(
  raw: string
): { ok: true; value: unknown[] } | { ok: false; error: string } {
  if (!raw) return { ok: true, value: [] }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'invalid JSON' }
  }
  if (!Array.isArray(parsed)) return { ok: false, error: 'must be a JSON array' }
  return { ok: true, value: parsed }
}

export function extractCorrelationConfigSpecs(canvas: CanvasSnapshot): CorrelationConfigSpec[] {
  const items = canvas.items ?? canvas.sections ?? []
  return items.map((item) => {
    const f = item.fields ?? {}
    return {
      itemId: item.id,
      sourceId: asString(f.sourceId),
      name: asString(f.name) || item.name,
      attributesRaw:
        typeof f.attributes === 'string'
          ? f.attributes.trim()
          : Array.isArray(f.attributes)
            ? JSON.stringify(f.attributes)
            : '',
    }
  })
}

export default function validate(ctx: PipelineContext): ValidationResult {
  const errors: ValidationResult['errors'] = []
  const warnings: ValidationResult['warnings'] = []
  const specs = extractCorrelationConfigSpecs(ctx.canvas)
  const sources = new Set<string>()
  if(!specs.length) errors.push({field:'items',message:'Select at least one source.',code:'required'})

  specs.forEach((spec, i) => {
    const prefix = `items[${i}]`

    if (!spec.name) {
      errors.push({ field: `${prefix}.name`, message: 'Name is required', code: 'required' })
    } else {
      if (spec.name.length > MAX_NAME_LENGTH) {
        errors.push({ field: `${prefix}.name`, message: `Name must be ${MAX_NAME_LENGTH} characters or fewer`, code: 'too_long' })
      }

    }

    if(!validSource(spec.sourceId)||sources.has(spec.sourceId))
      errors.push({field:prefix+'.sourceId',message:'Provide a unique source ID.',code:'invalid_source'})
    sources.add(spec.sourceId)
    if(!spec.attributesRaw)errors.push({field:prefix+'.attributes',message:'Declare assignments explicitly. Use [] to clear them.',code:'required'})
    const parsed = parseJsonArray(spec.attributesRaw)
    if (!parsed.ok) {
      errors.push({ field: `${prefix}.attributes`, message: `Attributes must be a JSON array: ${parsed.error}`, code: 'invalid_attributes' })
    }
  })

  return { valid: errors.length === 0, errors, warnings }
}

export function validSource(id:unknown):id is string {return typeof id==='string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id)}
