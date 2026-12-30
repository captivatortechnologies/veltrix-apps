import type { DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import { buildOrcaClient, type OrcaClient } from '../../lib/orcaApi'
import { dataFromEnvelope, priorServerId } from '../../lib/reconcile'
import {
  filterKeyOf,
  buildBusinessUnitBody,
  type BusinessUnitRollbackData,
  type BusinessUnitRollbackEntry,
  type OrcaBusinessUnit,
} from './_shared'

/**
 * Deploy Orca business units (filters) over the REST API:
 *   read prior ids: ctx.platform.getLatestDeployment().rollbackData
 *   read (update/restore): GET  /api/business_units/{id}
 *   create:                POST /api/business_units        -> { data: { id } }
 *   update:                PUT  /api/business_units/{id}
 *
 * Preserve the server ID for the next deployment.
 */
export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const built = buildOrcaClient(ctx.component.hostname, ctx.credential, ctx.settings)
  if ('error' in built) {
    return { success: false, message: built.error }
  }
  const { client, baseUrl } = built

  const items = ctx.canvas.items ?? ctx.canvas.sections ?? []

  const previous: BusinessUnitRollbackEntry[] = []
  const applied: string[] = []

  try {
    const current = (ctx as { currentRollbackData?: unknown }).currentRollbackData
    const last = current !== undefined ? { rollbackData: current }
      : await ctx.platform.getLatestDeployment(ctx.canvas.canvasId, { status: 'SUCCEEDED' })
    const previousData = (last?.rollbackData ?? {}) as BusinessUnitRollbackData
    if (last && (!Array.isArray(previousData.previous) || previousData.previous.some((e) => !e.serverId)))
      throw Error('Cannot resolve previous Orca business unit IDs')
    for (const item of items) {
      const itemId = item.id ?? ''
      const name = String(item.fields.name ?? '').trim()
      if (!name) continue

      const body = buildBusinessUnitBody(item.fields)
      const knownId = priorServerId(previousData.previous, itemId, name)

      // Confirm the prior unit still exists (and capture its body for restore).
      const prior = knownId ? await readBusinessUnit(client, knownId) : null

      if (
        knownId &&
        (!prior ||
          prior.id !== knownId ||
          !prior.name ||
          prior.bu_type !== 'combined_filter' ||
          !filterKeyOf(prior))
      )
        throw Error('Cannot safely read or represent the prior business unit scope')
      if (knownId && prior) {
        const res = await client.request<unknown>(
          'PUT',
          `/api/business_units/${encodeURIComponent(knownId)}`,
          body,
        )
        if (res.error) throw new Error(`update business unit "${name}" failed: ${res.error}`)
        previous.push({ itemId, name, serverId: knownId, existed: true, prior })
      } else {
        const res = await client.request<unknown>('POST', '/api/business_units', body)
        if (res.error) throw new Error(`create business unit "${name}" failed: ${res.error}`)
        const created = dataFromEnvelope<OrcaBusinessUnit>(res.data)
        const newId = created?.id ?? null
        if (typeof newId !== 'string' || !newId.trim())
          throw Error('Orca did not confirm the new business unit ID. Verify the operation before retrying.')
        previous.push({ itemId, name, serverId: newId, existed: false, prior: null })
      }
      applied.push(name)
    }

    return {
      success: true,
      message: `Applied ${applied.length} business unit(s) to ${baseUrl}: ${applied.join(', ') || '(none)'}`,
      artifacts: { baseUrl, applied },
      rollbackData: { previous } satisfies BusinessUnitRollbackData,
    }
  } catch (error) {
    return {
      success: false,
      message: `Business unit deploy failed after ${applied.length} of ${items.length}: ${
        error instanceof Error ? error.message : 'Unknown error'
      }`,
      artifacts: { baseUrl, applied },
      rollbackData: { previous } satisfies BusinessUnitRollbackData,
    }
  }
}

/** GET one business unit by id, returning its body or null when gone / unreadable. */
async function readBusinessUnit(client: OrcaClient, id: string): Promise<OrcaBusinessUnit | null> {
  const res = await client.request<unknown>('GET', `/api/business_units/${encodeURIComponent(id)}`)
  if (res.error) return null
  return dataFromEnvelope<OrcaBusinessUnit>(res.data)
}
