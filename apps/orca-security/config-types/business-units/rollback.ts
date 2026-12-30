import type { RollbackContext, RollbackResult } from '@veltrixsecops/app-sdk'
import { buildOrcaClient } from '../../lib/orcaApi'
import { filterKeyOf, type BusinessUnitRollbackData } from './_shared'

/**
 * Undo a business-units deploy from rollbackData.previous (written by deploy()):
 *   - a unit we CREATED (existed=false) -> DELETE /api/business_units/{id}
 *   - a unit we UPDATED (existed=true)  -> PUT    /api/business_units/{id} with the
 *                                          prior body (restore)
 * Treat missing IDs as a rollback failure.
 */
export default async function rollback(ctx: RollbackContext): Promise<RollbackResult> {
  const data = (ctx.rollbackData ?? {}) as BusinessUnitRollbackData
  const previous = data.previous ?? []
  if (previous.length === 0) return { success: true, message: 'Nothing to roll back.' }

  const built = buildOrcaClient(ctx.component.hostname, ctx.credential, ctx.settings)
  if ('error' in built) {
    return { success: false, message: built.error }
  }
  const { client } = built

  let restored = 0
  let deleted = 0

  try {
    for (const entry of previous) {
      if (!entry.serverId) {
        throw Error('Incomplete rollback identity')
      }
      const path = `/api/business_units/${encodeURIComponent(entry.serverId)}`
      if (entry.existed && entry.prior) {
        if (entry.prior.id !== entry.serverId || !filterKeyOf(entry.prior))
          throw Error('Cannot restore a legacy or incomplete business unit snapshot')
        const res = await client.request('PUT', path, entry.prior)
        if (res.error) throw new Error(`restore business unit "${entry.name}" failed: ${res.error}`)
        restored++
      } else if (!entry.existed) {
        const res = await client.request('DELETE', path)
        // A unit already gone (404) is an acceptable rollback outcome.
        if (res.error && res.status !== 404)
          throw new Error(`delete business unit "${entry.name}" failed: ${res.error}`)
        deleted++
      } else {
        throw Error('Missing previous business unit snapshot')
      }
    }
    return {
      success: true,
      message: `Rolled back business units: ${restored} restored, ${deleted} deleted.`,
    }
  } catch (error) {
    return {
      success: false,
      message: `Rollback failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    }
  }
}
