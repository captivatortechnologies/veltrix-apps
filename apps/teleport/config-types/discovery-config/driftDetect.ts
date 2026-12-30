import type { DriftContext, DriftDiff, DriftResult } from '@veltrixsecops/app-sdk'
import { buildTeleportClient } from '../../lib/teleport'
import { getDiscoveryConfig } from './deploy'
import { extractDiscoveryConfigSpecs, parseMatcherJson } from './validate'

import { matchesManaged } from '../../lib/managed'
export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const diffs: DriftDiff[] = []

  const built = buildTeleportClient(ctx.component.hostname, ctx.credential, ctx.settings)
  if ('error' in built) {
    return { hasDrift: false, diffs: [], checked: false }
  }
  const { client } = built

  const specs = extractDiscoveryConfigSpecs(ctx.deployedConfig).filter((s) => s.name && s.discoveryGroup)

  let checked = specs.length > 0 && specs.length === ctx.deployedConfig.sections?.length
  for (const spec of specs) {
    try {
      const live = await getDiscoveryConfig(client, spec.name)

      if (!live) {
        diffs.push({ field: spec.name, expected: 'exists', actual: 'missing', severity: 'critical' })
        continue
      }

      if (spec.discoveryGroup !== (live.discoveryGroup ?? '')) {
        diffs.push({
          field: `${spec.name}.discoveryGroup`,
          expected: spec.discoveryGroup,
          actual: live.discoveryGroup ?? '',
          severity: 'critical',
        })
      }

      const matcherFields: Array<[string, string, unknown[] | undefined]> = [
        ['awsMatchersJson', 'aws', live.aws],
        ['azureMatchersJson', 'azureMatchers', live.azureMatchers],
        ['gcpMatchersJson', 'gcpMatchers', live.gcpMatchers],
        ['kubeMatchersJson', 'kube', live.kube],
      ]
      for (const [specKey, label, liveValue] of matcherFields) {
        const parsed = parseMatcherJson((spec as unknown as Record<string, string>)[specKey])
        if (!parsed.ok) throw new Error('Invalid matcher declaration')
        if (!matchesManaged(normalizeTags(parsed.value), normalizeTags(liveValue ?? []))) {
          diffs.push({ field: spec.name + '.' + label, expected: 'Deployed matchers', actual: 'Matchers differ', severity: 'critical' })
        }
      }
    } catch {
      checked = false
    }
  }

  return { hasDrift: diffs.length > 0, diffs, checked }
}

// Teleport serializes singleton AWS tag values as scalars.
function normalizeTags(items: unknown[]) {
  return items.map(value => {
    const item = value as Record<string, unknown>
    if (!item?.tags || typeof item.tags !== 'object') return value
    return { ...item, tags: Object.fromEntries(Object.entries(item.tags).map(([name, v]) =>
      [name, typeof v === 'string' ? [v] : v])) }
  })
}
