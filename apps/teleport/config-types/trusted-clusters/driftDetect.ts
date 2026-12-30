import type { DriftContext, DriftDiff, DriftResult } from '@veltrixsecops/app-sdk'
import { buildTeleportClient } from '../../lib/teleport'
import { resourceMatches } from '../../lib/managed'
import { getTrustedCluster } from './deploy'
import { extractTrustedClusterSpecs, buildTrustedClusterYaml } from './validate'

// Never include connector secrets or trust tokens in drift reports.
export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const diffs: DriftDiff[] = []

  const built = buildTeleportClient(ctx.component.hostname, ctx.credential, ctx.settings)
  if ('error' in built) {
    return { hasDrift: false, diffs: [], checked: false }
  }
  const { client } = built

  const specs = extractTrustedClusterSpecs(ctx.deployedConfig).filter((s) => s.name && s.spec)

  let checked = specs.length > 0 && specs.length === ctx.deployedConfig.sections?.length
  for (const spec of specs) {
    try {
      const live = await getTrustedCluster(client, spec.name)

      if (!live) {
        diffs.push({ field: spec.name, expected: 'exists', actual: 'missing', severity: 'critical' })
        continue
      }

      if (!resourceMatches(buildTrustedClusterYaml(spec), live.content ?? '')) {
        diffs.push({ field: `${spec.name}.spec`, expected: 'Deployed settings', actual: 'Settings differ', severity: 'critical' })
      }
    } catch {
      checked = false
    }
  }

  return { hasDrift: diffs.length > 0, diffs, checked }
}
