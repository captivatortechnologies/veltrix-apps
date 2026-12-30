import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import { buildVisionOneClient } from '../../lib/visionOneApi'
import { extractCustomRuleFields } from './_shared'
import { readRule, targets } from './identity'

export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const { component, credential, settings } = ctx

  const diffs: DriftDiff[] = []

  if (!credential) return { hasDrift: false, diffs, checked: false }

  const built = buildVisionOneClient(component?.hostname, credential, settings)
  if ('error' in built) return { hasDrift: false, diffs, checked: false }
  const { client } = built

  try {
    for (const { item, id } of await targets(ctx)) {
      const fields = extractCustomRuleFields(item.fields)
      const match = await readRule(client, id)
      for (const key of [
        'name',
        'description',
        'riskLevel',
        'provider',
        'service',
        'resourceType',
        'enabled',
      ] as const) {
        if (fields[key] !== match[key])
          diffs.push({
            field: fields.name + '.' + key,
            expected: String(fields[key]),
            actual: String(match[key]),
            severity: 'warning',
          })
      }
    }
    return { hasDrift: diffs.length > 0, diffs }
  } catch {
    return { hasDrift: false, diffs: [], checked: false }
  }
}
