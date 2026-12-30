import { readTaggedFieldCategories } from '../../lib/lookups'
import type { DriftContext, DriftResult } from '@veltrixsecops/app-sdk'
import { buildQRadarClient, readQRadarSettings, resolveQRadarCredential } from '../../lib/qradar'
import { extractTaggedFieldCategorySpecs } from './validate'

type Diffs = DriftResult['diffs']

export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const settings = readQRadarSettings(ctx.settings)
  const cred = resolveQRadarCredential(ctx.credential, settings)
  if (!cred) return { hasDrift: false, diffs: [], checked: false }
  const client = buildQRadarClient(cred, settings)

  const specs = extractTaggedFieldCategorySpecs(ctx.deployedConfig).filter((s) => s.name)
  const live = await readTaggedFieldCategories(client)
  if (!live) return { hasDrift: false, diffs: [], checked: false }
  const byName = new Set(live.filter((c) => c.name).map((c) => String(c.name).toLowerCase()))

  const diffs: Diffs = []
  for (const spec of specs) {
    if (!byName.has(spec.name.toLowerCase())) {
      diffs.push({ field: spec.name, expected: 'present', actual: 'absent', severity: 'critical' })
    }
  }

  return { hasDrift: diffs.length > 0, diffs }
}
