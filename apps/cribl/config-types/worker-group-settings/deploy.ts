import type { DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import { buildCriblUrl, criblConnect, getJson, sendJson, groupResourcePath } from '../../lib/criblApi'
import { resolveWorkerGroup, itemsFromList, canonicalJson } from '../../lib/criblCommon'
import { parseSettings, deepPick, WORKER_GROUP_SETTINGS_RESOURCE } from './_shared'

function restorable(value: unknown): boolean {
  if (value === undefined) return false
  if (!value || typeof value !== 'object' || Array.isArray(value)) return true
  return Object.keys(value).length > 0 && Object.values(value).every(restorable)
}

/**
 * Deploy Worker Group Settings over the REST API:
 *   read (rollback snapshot): GET   /api/v1/m/<group>/system/settings/conf
 *   update:                   PATCH /api/v1/m/<group>/system/settings/conf   with the declared (partial) settings object
 *
 * There is no create/delete for this singleton — it always exists — so every
 * deploy is an update. rollbackData records the prior values for the declared settings per
 * group so rollback can restore an exact prior
 * state. See _shared.ts for the blast-radius warning.
 */
export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const { component, credential, connectivity, connectivityProvider, canvas, settings } = ctx
  const items = canvas.items ?? canvas.sections ?? []

  if (!credential)
    return { success: false, message: 'Missing credential for Worker Group Settings deployment' }

  const base = buildCriblUrl(
    component,
    connectivity,
    connectivityProvider,
    Number(settings?.cribl_api_port) || undefined,
  )

  const previous: Array<{ group: string; settings: Record<string, unknown> | null }> = []
  const applied: string[] = []

  try {
    const headers = await criblConnect(base, credential)

    for (const item of items) {
      const group = resolveWorkerGroup(item.fields, settings ?? {})
      const { settings: declared, error } = parseSettings(item.fields.settings)
      if (error || !declared) {
        return {
          success: false,
          message: `Worker Group Settings (${group || 'single-instance'}): ${error ?? 'invalid settings'}`,
          artifacts: { applied },
          rollbackData: { previous },
        }
      }

      const url = groupResourcePath(base, group, WORKER_GROUP_SETTINGS_RESOURCE)
      const current = itemsFromList<Record<string, unknown>>(await getJson<unknown>(url, headers))[0]
      if (!current) throw new Error('Missing worker group settings snapshot')
      const priorSettings = deepPick(current, declared)
      if (!restorable(priorSettings)) throw new Error('Worker group setting has no restorable prior value')
      await sendJson('PATCH', url, headers, declared)
      previous.push({ group, settings: priorSettings })
      const saved = itemsFromList<Record<string, unknown>>(await getJson<unknown>(url, headers))[0]
      if (!saved || canonicalJson(deepPick(saved, declared)) !== canonicalJson(declared)) {
        throw new Error('Worker group settings did not match after the update')
      }
      applied.push(group || '(single-instance)')
    }

    return {
      success: true,
      message: `Applied Worker Group Settings for ${applied.length} group(s): ${applied.join(', ') || '(none)'}`,
      artifacts: { applied },
      rollbackData: { previous },
    }
  } catch (error) {
    return {
      success: false,
      message: `Worker Group Settings deploy failed after ${applied.length} group(s): ${error instanceof Error ? error.message : 'Unknown error'}`,
      artifacts: { applied },
      rollbackData: { previous },
    }
  }
}
