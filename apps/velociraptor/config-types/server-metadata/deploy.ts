import type { DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import {
  buildClient,
  vqlTimeoutMs,
  parseMetadataEntries,
  readServerMetadata,
  liveMetadataValue,
  serverSetMetadataVQL,
  GET_SERVER_METADATA_VQL,
} from './_shared'

/** One key's prior state, recorded so rollback can restore exactly it. */
interface PreviousEntry {
  key: string
  existed: boolean
  priorValue: string | null
}

/** Save a rollback base before patching only the keys declared in this canvas. */
export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const { component, credential, connectivity, canvas, settings } = ctx
  const items = canvas.items ?? canvas.sections ?? []
  const item = items[0]

  if (!credential) {
    return { success: false, message: 'Missing credential for server-metadata deployment' }
  }
  if (!item) {
    return { success: false, message: 'No server-metadata configuration to apply' }
  }

  const entries = parseMetadataEntries(item.fields.metadata)
  if (entries.length === 0) {
    return { success: true, message: 'No metadata keys declared — nothing to apply.', rollbackData: { previous: [] } }
  }

  const timeoutMs = vqlTimeoutMs(settings)
  let client
  try {
    client = await buildClient(component, credential, connectivity, settings)
  } catch (error) {
    return { success: false, message: `Could not connect to Velociraptor: ${error instanceof Error ? error.message : 'Unknown error'}` }
  }

  let previous: PreviousEntry[] = []
  try {
    const current = readServerMetadata(await client.runVQL(GET_SERVER_METADATA_VQL, { timeoutMs }))
    previous = entries.map(({ key }) => {
      if (Object.prototype.hasOwnProperty.call(current, key) && typeof current[key] !== 'string') {
        throw new Error('Cannot safely restore a non-string metadata value')
      }
      const priorValue = liveMetadataValue(current, key)
      return { key, existed: priorValue !== undefined, priorValue: priorValue ?? null }
    })

    const patch = Object.fromEntries(entries.map(({key,value}) => [key,value]))
    await client.runVQL(serverSetMetadataVQL(patch), { timeoutMs })
    const saved = readServerMetadata(await client.runVQL(GET_SERVER_METADATA_VQL, { timeoutMs }))
    if (entries.some(({key,value}) => liveMetadataValue(saved,key) !== value)) {
      throw new Error('Server metadata did not match the requested values after deployment')
    }
    return {
      success: true,
      message: `Applied ${entries.length} server metadata key(s): ${entries.map((e) => e.key).join(', ')}.`,
      artifacts: { applied: entries.map((e) => e.key) },
      rollbackData: { previous },
    }
  } catch (error) {
    return {
      success: false,
      message: `Server-metadata deploy failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      rollbackData: { previous },
    }
  } finally {
    await client.close().catch(() => {})
  }
}
