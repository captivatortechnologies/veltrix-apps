import type { DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import { artifactSetVQL, artifactDefinitionsVQL } from '../../lib/velociraptorApi'
import {
  buildClient,
  artifactsFromRows,
  findArtifact,
  definitionOf,
  vqlTimeoutMs,
  validateArtifactDefinition,
  normalizeDefinition,
} from './_shared'

/**
 * Deploy Velociraptor custom artifacts over the gRPC API (mutual TLS) by running
 * VQL:
 *   read (rollback): SELECT * FROM artifact_definitions(names=[...])  — prior YAML
 *   upsert:          SELECT artifact_set(definition=<yaml>) FROM scope()
 *
 * The artifact name is the stable identity. rollbackData records, per artifact,
 * the PRIOR definition YAML (null when it did not exist) so rollback can restore
 * it or delete the one we created.
 *
 * Tested against Velociraptor 0.77.6.
 */
export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const { component, credential, connectivity, canvas, settings } = ctx
  const items = canvas.items ?? canvas.sections ?? []

  if (!credential) {
    return { success: false, message: 'Missing credential for custom-artifact deployment' }
  }

  const previous: Array<{ name: string; definition: string | null }> = []
  const applied: string[] = []
  const timeoutMs = vqlTimeoutMs(settings)

  let client
  try {
    client = await buildClient(component, credential, connectivity, settings)
  } catch (error) {
    return { success: false, message: `Could not connect to Velociraptor: ${error instanceof Error ? error.message : 'Unknown error'}` }
  }

  try {
    const names = items.map((item) => String(item.fields.name ?? '').trim()).filter(Boolean)
    if (!names.length || names.length !== items.length || new Set(names).size !== names.length) {
      throw new Error('Each artifact must have a unique name')
    }
    const live = artifactsFromRows(await client.runVQL(artifactDefinitionsVQL(names), { timeoutMs }))
    for (const item of items) {
      const name = String(item.fields.name ?? '').trim()
      const definition = String(item.fields.definition ?? '')
      const check = validateArtifactDefinition(definition)
      if (!check.ok || check.name !== name) throw new Error('Artifact definition does not match the configured name')

      const existing = findArtifact(live, name)
      if (existing && !definitionOf(existing).trim()) throw new Error('Missing prior artifact definition')
      previous.push({ name, definition: existing ? definitionOf(existing) : null })

      await client.runVQL(artifactSetVQL(definition), { timeoutMs })
      const saved = findArtifact(artifactsFromRows(await client.runVQL(artifactDefinitionsVQL([name]), {timeoutMs})),name)
      if (!saved || normalizeDefinition(definitionOf(saved)) !== normalizeDefinition(definition)) {
        throw new Error('Could not verify the saved artifact')
      }
      applied.push(name)
    }

    return {
      success: true,
      message: `Applied ${applied.length} custom artifact(s): ${applied.join(', ') || '(none)'}`,
      artifacts: { applied },
      rollbackData: { previous },
    }
  } catch (error) {
    return {
      success: false,
      message: `Custom-artifact deploy failed after ${applied.length} artifact(s): ${error instanceof Error ? error.message : 'Unknown error'}`,
      artifacts: { applied },
      rollbackData: { previous },
    }
  } finally {
    await client.close().catch(() => {})
  }
}
