import type { RollbackContext, RollbackResult } from '@veltrixsecops/app-sdk'
import { artifactSetVQL, artifactDeleteVQL, artifactDefinitionsVQL } from '../../lib/velociraptorApi'
import { buildClient, vqlTimeoutMs, normalizeDefinition, artifactsFromRows, findArtifact, definitionOf, validateArtifactDefinition } from './_shared'

/**
 * Undo a custom-artifacts deploy from rollbackData.previous (written by deploy()):
 * for each entry, restore the prior definition via artifact_set(), or — when the
 * artifact was newly created (prior definition null) — remove it via
 * artifact_delete(). Applied over the gRPC API (mutual TLS).
 *
 * Tested against Velociraptor 0.77.6.
 */
export default async function rollback(ctx: RollbackContext): Promise<RollbackResult> {
  const { component, credential, connectivity, settings } = ctx
  const data = (ctx.rollbackData ?? {}) as {
    previous?: Array<{ name: string; definition: string | null }>
  }
  const previous = data.previous ?? []
  if (previous.length === 0) return { success: true, message: 'Nothing to roll back.' }

  if (!credential) {
    return { success: false, message: 'Missing credential for custom-artifact rollback' }
  }

  const timeoutMs = vqlTimeoutMs(settings)
  let client
  try {
    client = await buildClient(component, credential, connectivity, settings)
  } catch (error) {
    return { success: false, message: `Could not connect to Velociraptor: ${error instanceof Error ? error.message : 'Unknown error'}` }
  }

  let restored = 0
  let deleted = 0
  try {
    for (const { name, definition } of previous) {
      if (!name || (definition !== null && (!definition || validateArtifactDefinition(definition).name !== name))) {
        throw new Error('Incomplete artifact rollback data')
      }
      if (definition) {
        await client.runVQL(artifactSetVQL(definition), { timeoutMs })
        restored++
      } else {
        await client.runVQL(artifactDeleteVQL(name), { timeoutMs })
        deleted++
      }
      const saved = findArtifact(artifactsFromRows(await client.runVQL(artifactDefinitionsVQL([name]), {timeoutMs})),name)
      if (definition === null ? !!saved : !saved || normalizeDefinition(definitionOf(saved)) !== normalizeDefinition(definition)) {
        throw new Error('Could not verify artifact rollback')
      }
    }
    return {
      success: true,
      message: `Rolled back custom artifacts: ${restored} restored, ${deleted} deleted.`,
    }
  } catch (error) {
    return { success: false, message: `Rollback failed: ${error instanceof Error ? error.message : 'Unknown error'}` }
  } finally {
    await client.close().catch(() => {})
  }
}
