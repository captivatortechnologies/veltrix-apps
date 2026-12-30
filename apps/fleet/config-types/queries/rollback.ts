import type { RollbackContext, RollbackResult } from '@veltrixsecops/app-sdk'
import { buildFleetUrl, buildAuthHeader, sendJson, FLEET_API_BASE } from '../../lib/fleetApi'
import type { FleetQuery } from './_shared'

/**
 * Undo a saved-query deploy from rollbackData.previous (written by deploy()): for
 * each entry, PATCH the prior query fields back, or DELETE the query we created
 * (its prior body was null). Applied over the Fleet REST API. Delete only by the report ID returned at creation.
 */
function priorBody(q: FleetQuery): Record<string, unknown> {
  return {
    name: q.name,
    query: q.query ?? '',
    description: q.description ?? '',
    interval: q.interval ?? 0,
    platform: q.platform ?? '',
    observer_can_run: q.observer_can_run ?? false,
  }
}

export default async function rollback(ctx: RollbackContext): Promise<RollbackResult> {
  const { component, credential, connectivity, connectivityProvider } = ctx
  const data = (ctx.rollbackData ?? {}) as { previous?: Array<{ name: string; query: FleetQuery | null; createdId?: number }> }
  const previous = data.previous ?? []
  if (previous.length === 0) return { success: true, message: 'Nothing to roll back.' }

  if (!credential) {
    return { success: false, message: 'Missing credential for saved-query rollback' }
  }

  const base = buildFleetUrl(component, connectivity, connectivityProvider)
  const headers = buildAuthHeader(credential)

  let restored = 0
  let deleted = 0
  try {
    for (const { name, query, createdId } of [...previous].reverse()) {
      if (query) {
        await sendJson('PATCH', `${base}${FLEET_API_BASE}/reports/${query.id}`, headers, priorBody(query))
        restored++
      } else {
        if (!createdId || !Number.isSafeInteger(createdId)) throw new Error('Missing created report ID.')
        await sendJson('DELETE', `${base}${FLEET_API_BASE}/reports/${createdId}`, headers)
        deleted++
      }
    }
    return { success: true, message: `Rolled back saved queries: ${restored} restored, ${deleted} removed.` }
  } catch (error) {
    return { success: false, message: `Rollback failed: ${error instanceof Error ? error.message : 'Unknown error'}` }
  }
}
