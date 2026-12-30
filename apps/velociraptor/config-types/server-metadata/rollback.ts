import type { RollbackContext, RollbackResult } from '@veltrixsecops/app-sdk'
import { buildClient, vqlTimeoutMs, readServerMetadata, serverSetMetadataVQL, GET_SERVER_METADATA_VQL } from './_shared'

interface PreviousEntry {
  key: string
  existed: boolean
  priorValue: string | null
}

/**
 * Undo a server-metadata deploy from rollbackData.previous (written by deploy()):
 *   - a key this deploy CREATED (existed=false) → removed from the dict
 *   - a key that existed with a known prior value → restored to that value
 * Only the recorded keys are touched — any OTHER key on the server's metadata
 * store is left untouched. Verify restored and deleted keys after the write.
 */
export default async function rollback(ctx: RollbackContext): Promise<RollbackResult> {
  const { component, credential, connectivity, settings } = ctx
  const data = (ctx.rollbackData ?? {}) as { previous?: PreviousEntry[] }
  const previous = data.previous ?? []
  if (previous.length === 0) return { success: true, message: 'Nothing to roll back.' }

  if (!credential) {
    return { success: false, message: 'Missing credential for server-metadata rollback' }
  }

  const timeoutMs = vqlTimeoutMs(settings)
  let client
  try {
    client = await buildClient(component, credential, connectivity, settings)
  } catch (error) {
    return { success: false, message: `Could not connect to Velociraptor: ${error instanceof Error ? error.message : 'Unknown error'}` }
  }

  try {
    const patch = Object.fromEntries(previous.map(({key,existed,priorValue}) => [key, existed ? priorValue : null]))
    await client.runVQL(serverSetMetadataVQL(patch), { timeoutMs })
    const saved = readServerMetadata(await client.runVQL(GET_SERVER_METADATA_VQL, { timeoutMs }))
    for (const {key,existed,priorValue} of previous) {
      if (Object.prototype.hasOwnProperty.call(saved,key) !== existed || (existed && saved[key] !== priorValue)) {
        throw new Error('Server metadata restoration could not be verified')
      }
    }
    const restored = previous.filter(entry => entry.existed).length
    const removed = previous.length-restored
    return { success: true, message: `Rolled back server metadata: ${restored} key(s) restored, ${removed} key(s) removed.` }
  } catch (error) {
    return { success: false, message: `Rollback failed: ${error instanceof Error ? error.message : 'Unknown error'}` }
  } finally {
    await client.close().catch(() => {})
  }
}
