import type { DriftContext, DriftResult, DriftDiff } from '@veltrixsecops/app-sdk'
import { buildSoarUrl, buildAuthHeader } from '../../lib/soarApi'
import { readList } from './readList'
import { buildListSpec } from './_shared'

/** Compare the last deployed rows with the named list. */
export default async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const { component, credential, connectivity } = ctx
  const canvas = ctx.deployedConfig ?? ctx.canvas
  const items = canvas.items ?? canvas.sections ?? []
  const diffs: DriftDiff[] = []

  if (!credential) return { hasDrift: false, diffs, checked: false }

  const base = buildSoarUrl(component, connectivity)
  const headers = buildAuthHeader(credential)

  let checked = true
  for (const item of items) {
    const spec = buildListSpec(item.fields)
    if (!spec.id || spec.error || !spec.content) {
      checked = false
      continue
    }
    try {
      const row = await readList(base, headers, spec.id)
      if (!row) diffs.push({ field: spec.id, expected: 'present', actual: 'missing', severity: 'critical' })
      else if (JSON.stringify(spec.content) !== JSON.stringify(row.content))
        diffs.push({ field: spec.id, expected: spec.content, actual: row.content, severity: 'warning' })
    } catch {
      checked = false
    }
  }
  return { hasDrift: diffs.length > 0, diffs, ...(!checked ? { checked: false } : {}) }
}
