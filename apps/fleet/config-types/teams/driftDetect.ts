import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import { buildFleetUrl, buildAuthHeader } from '../../lib/fleetApi'
import { findTeamByName } from './_shared'

/**
 * Drift for teams: compare the team description we declare against the live team
 * in Fleet (the name is the identity). An incomplete read leaves the comparison unchecked.
 */
export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const { component, credential, connectivity, connectivityProvider, canvas } = ctx
  const items = canvas.items ?? canvas.sections ?? []
  const diffs: DriftDiff[] = []
  let incomplete = false

  if (!credential) return { hasDrift: false, diffs, checked: false }

  const base = buildFleetUrl(component, connectivity, connectivityProvider)
  const headers = buildAuthHeader(credential)

  for (const item of items) {
    const name = String(item.fields.name ?? '').trim()
    if (!name) continue

    let live
    try { live = await findTeamByName(base, headers, name) }
    catch { incomplete = true; continue }
    if (!live) {
      diffs.push({ field: name, expected: 'present', actual: 'missing', severity: 'warning' })
      continue
    }

    const expectedDescription = String(item.fields.description ?? '').trim()
    if ((live.description ?? '') !== expectedDescription) {
      diffs.push({ field: `${name}.description`, expected: expectedDescription, actual: live.description ?? null, severity: 'warning' })
    }
  }

  return { hasDrift: diffs.length > 0, diffs, ...(incomplete ? { checked: false } : {}) }
}
