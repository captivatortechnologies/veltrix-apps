import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import { buildCortexClient } from '../../lib/cortexXdrApi'
import { findExclusionByName, listExclusions, normalizeName } from './_shared'

/** Only compare fields on unambiguous live records. The filter shape remains unverified. */
const COMPARED_FIELDS: Array<'comment' | 'disabled'> = ['comment', 'disabled']

export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const { component, credential, settings, canvas } = ctx
  const items = canvas.items ?? canvas.sections ?? []
  const diffs: DriftDiff[] = []

  if (!credential) return { hasDrift: false, diffs, checked: false }

  const built = buildCortexClient(component?.hostname, credential, settings)
  if ('error' in built) return { hasDrift: false, diffs, checked: false }
  const { client } = built

  let live
  try {
    live = await listExclusions(client)
  } catch {
    return { hasDrift: false, diffs, checked: false }
  }

  let complete = true
  for (const item of items) {
    const name = String(item.fields.name ?? '').trim()
    if (!name) continue
    const match = findExclusionByName(live, name)
    if (!match) {
      complete = false
      continue
    }

    for (const field of COMPARED_FIELDS) {
      const expected = String(item.fields[field] ?? '').trim()
      if (!expected) continue // an optional field the user left blank is not asserted
      const actual = String((match as Record<string, unknown>)[field] ?? '').trim()
      if (normalizeName(actual) !== normalizeName(expected)) {
        diffs.push({ field: `${name}.${field}`, expected, actual, severity: 'warning' })
      }
    }
  }

  if (!complete && !diffs.length) return { hasDrift: false, diffs, checked: false }
  return { hasDrift: diffs.length > 0, diffs }
}
