import type { DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import { buildCortexClient, cortexWriteError } from '../../lib/cortexXdrApi'
import { IOC_ENDPOINTS, buildIocFields, findIoc, readIocs, type CortexIoc } from './_shared'

/** Capture existing indicators before issuing the bulk upsert. */
export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const { component, credential, settings, canvas } = ctx
  const items = canvas.items ?? canvas.sections ?? []

  if (!credential) {
    return { success: false, message: 'Missing credential for indicator deployment' }
  }

  const built = buildCortexClient(component?.hostname, credential, settings)
  if ('error' in built) {
    return { success: false, message: built.error }
  }
  const { client } = built

  const previous: Array<{ indicator: string; prior: CortexIoc | null }> = []
  const iocs: CortexIoc[] = []
  const applied: string[] = []

  try {
    const live = await readIocs(
      client,
      items.map((item) => String(item.fields.indicator ?? '')),
    )

    for (const item of items) {
      const indicator = String(item.fields.indicator ?? '').trim()
      if (!indicator) continue
      iocs.push(buildIocFields(item.fields))
      previous.push({ indicator, prior: findIoc(live, indicator) })
      applied.push(indicator)
    }

    if (iocs.length === 0) {
      return {
        success: true,
        message: 'No indicators to apply.',
        artifacts: { applied: [] },
        rollbackData: { previous: [] },
      }
    }

    // Bulk upsert — insert_jsons accepts an array in request_data.
    const res = await client.post(IOC_ENDPOINTS.insert, { request_data: iocs })
    const error = cortexWriteError(res)
    if (error) {
      return {
        success: false,
        message: `Indicator deploy failed: ${error}`,
        artifacts: { applied: [] },
        rollbackData: { previous },
      }
    }

    return {
      success: true,
      message: `Applied ${applied.length} indicator(s): ${applied.join(', ') || '(none)'}`,
      artifacts: { applied },
      rollbackData: { previous },
    }
  } catch (error) {
    return {
      success: false,
      message: `Indicator deploy failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      artifacts: { applied: [] },
      rollbackData: { previous },
    }
  }
}
