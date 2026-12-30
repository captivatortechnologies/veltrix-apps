import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import { buildTaniumBaseUrl, resolveTaniumSession } from '../../lib/taniumApi'
import { getEntityByName } from '../../lib/taniumRestEntity'
import { SENSORS_RESOURCE, primaryQueryOf, type TaniumSensor } from './_shared'

/** Missing deployed objects are drift. Unreadable objects are unchecked. */
export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const { component, credential, connectivity, connectivityProvider } = ctx
  const canvas = ctx.deployedConfig ?? ctx.canvas
  const items = canvas.items ?? canvas.sections ?? []
  const diffs: DriftDiff[] = []
  let incomplete = false

  if (!credential) return { hasDrift: false, diffs, checked: false }

  const base = buildTaniumBaseUrl(component, connectivity, connectivityProvider)

  let session: string
  try {
    session = await resolveTaniumSession(base, credential)
  } catch {
    return { hasDrift: false, diffs, checked: false }
  }

  for (const item of items) {
    const name = String(item.fields.name ?? '').trim()
    if (!name) continue

    let match: TaniumSensor | null
    try {
      match = await getEntityByName<TaniumSensor>(base, session, SENSORS_RESOURCE, name)
    } catch {
      incomplete = true
      continue
    }
    if (!match) {
      diffs.push({ field: name, expected: 'present', actual: 'missing', severity: 'critical' })
      continue
    }

    const actualQuery = primaryQueryOf(match)

    const expectedScript = String(item.fields.script ?? '').trim()
    const actualScript = String(actualQuery.script ?? '').trim()
    if (expectedScript && actualScript !== expectedScript) {
      diffs.push({
        field: `${name}.script`,
        expected: expectedScript,
        actual: actualScript,
        severity: 'warning',
      })
    }

    const expectedMaxAge = String(item.fields.maxAgeSeconds ?? '').trim()
    if (expectedMaxAge && /^\d+$/.test(expectedMaxAge)) {
      const actualMaxAge = match.max_age_seconds
      if (actualMaxAge !== undefined && String(actualMaxAge) !== expectedMaxAge) {
        diffs.push({
          field: `${name}.maxAgeSeconds`,
          expected: expectedMaxAge,
          actual: String(actualMaxAge),
          severity: 'info',
        })
      }
    }
  }

  return { hasDrift: diffs.length > 0, diffs, ...(incomplete ? { checked: false } : {}) }
}
