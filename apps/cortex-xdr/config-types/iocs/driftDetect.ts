import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import { buildCortexClient } from '../../lib/cortexXdrApi'
import { findIoc, readIocs, normalizeIndicator } from './_shared'

/**
 * Drift for IOCs: compare the severity, reputation, reliability and type we
 * declare against the live indicator in Cortex XDR. Best-effort — an indicator
 * that can't be matched (missing / transient error) is skipped rather than
 * raising false drift. Read-only: POST /indicators/get/.
 *
 * VERIFY the get response shape + IOC field names against a live Cortex
 * XDR tenant.
 */
const COMPARED_FIELDS: Array<{ field: 'type' | 'severity' | 'reputation' | 'reliability' }> = [
  { field: 'type' },
  { field: 'severity' },
  { field: 'reputation' },
  { field: 'reliability' },
]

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
    live = await readIocs(
      client,
      items.map((item) => String(item.fields.indicator ?? '')),
    )
  } catch {
    return { hasDrift: false, diffs, checked: false }
  }

  for (const item of items) {
    const indicator = String(item.fields.indicator ?? '').trim()
    if (!indicator) continue
    const match = findIoc(live, indicator)
    if (!match) continue

    for (const { field } of COMPARED_FIELDS) {
      const expected = String(item.fields[field] ?? '').trim()
      if (!expected) continue // an optional field the user left blank is not asserted
      const actual = String((match as Record<string, unknown>)[field] ?? '').trim()
      if (normalizeIndicator(actual) !== normalizeIndicator(expected)) {
        diffs.push({ field: `${indicator}.${field}`, expected, actual, severity: 'warning' })
      }
    }
  }

  return { hasDrift: diffs.length > 0, diffs }
}
