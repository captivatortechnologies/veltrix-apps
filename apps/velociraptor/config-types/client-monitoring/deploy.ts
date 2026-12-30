import type { DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import { splitList, asBool } from '../../lib/velociraptorApi'
import {
  buildClient,
  vqlTimeoutMs,
  readClientMonitoring,
  mergeClientMonitoring,
  applyMonitoring,
  GET_CLIENT_MONITORING_VQL,
  ALL_CLIENTS_LABEL,
  type ClientMonitoringConfig,
  type MonitoringGroup,
} from './_shared'

/**
 * Deploy Velociraptor client monitoring over the gRPC API (mutual TLS):
 *   read (rollback base): SELECT get_client_monitoring()               — prior table
 *   set (idempotent):     SELECT set_client_monitoring(value=<merged>) — one write
 *
 * Save the prior client settings without generated queries or revision numbers. Each authored group upserts by its label; the merge is
 * applied in-memory and written once.
 *
 * Tested against Velociraptor 0.77.6.
 */
export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const { component, credential, connectivity, canvas, settings } = ctx
  const items = canvas.items ?? canvas.sections ?? []

  if (!credential) {
    return { success: false, message: 'Missing credential for client-monitoring deployment' }
  }

  const timeoutMs = vqlTimeoutMs(settings)
  let client
  try {
    client = await buildClient(component, credential, connectivity, settings)
  } catch (error) {
    return { success: false, message: `Could not connect to Velociraptor: ${error instanceof Error ? error.message : 'Unknown error'}` }
  }

  let previousConfig: ClientMonitoringConfig | null = null
  try {
    previousConfig = readClientMonitoring(await client.runVQL(GET_CLIENT_MONITORING_VQL, { timeoutMs }))
    if (!previousConfig) throw new Error('Missing client monitoring rollback snapshot')
    const groups: MonitoringGroup[] = items.map((item) => ({
      label: String(item.fields.label ?? '').trim() || ALL_CLIENTS_LABEL,
      artifacts: splitList(item.fields.artifacts),
      enabled: asBool(item.fields.enabled, true),
    }))

    const merged = mergeClientMonitoring(previousConfig, groups)
    await applyMonitoring(client, merged, timeoutMs)

    const applied = groups.map((g) => g.label)
    return {
      success: true,
      message: `Applied client monitoring for ${applied.length} label group(s): ${applied.join(', ') || '(none)'}`,
      artifacts: { applied },
      rollbackData: { previousConfig },
    }
  } catch (error) {
    return {
      success: false,
      message: `Client-monitoring deploy failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      rollbackData: { previousConfig },
    }
  } finally {
    await client.close().catch(() => {})
  }
}
