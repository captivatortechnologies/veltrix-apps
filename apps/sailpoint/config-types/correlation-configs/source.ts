import type {
  DeployContext,
  DeployResult,
  DriftContext,
  DriftResult,
  RollbackContext,
  RollbackResult,
  HealthCheckContext,
  HealthCheckResult,
} from '@veltrixsecops/app-sdk'
import {
  buildIscClient,
  readIscSettings,
  resolveIscCredential,
  MISSING_CREDENTIAL_MESSAGE,
  parseJson,
  type IscClient,
} from '../../lib/isc'
import {
  extractCorrelationConfigSpecs,
  parseJsonArray,
  validSource,
  type LiveCorrelationConfig,
} from './validate'

function connect(ctx: DeployContext | RollbackContext | HealthCheckContext | DriftContext) {
  const settings = readIscSettings(ctx.settings)
  const cred = resolveIscCredential(ctx.credential, settings)
  return cred ? buildIscClient(cred, settings) : null
}
function endpoint(sourceId: string) {
  if (!validSource(sourceId)) throw Error('Supply a valid SailPoint source ID')
  return '/v2026/sources/' + encodeURIComponent(sourceId) + '/correlation-config'
}
type Entry = { sourceId: string; prior: LiveCorrelationConfig }
function readable(data: LiveCorrelationConfig | null): data is LiveCorrelationConfig {
  return (
    !!data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    (data.name === null || typeof data.name === 'string') &&
    (data.attributeAssignments === null || Array.isArray(data.attributeAssignments))
  )
}
async function current(client: IscClient, sourceId: string) {
  const res = await client.get(endpoint(sourceId))
  const value = res.ok ? parseJson<LiveCorrelationConfig>(res.body) : null
  if (!readable(value)) throw Error('Existing correlation configuration unavailable')
  return value
}
export async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const client = connect(ctx)
  if (!client) return { success: false, message: MISSING_CREDENTIAL_MESSAGE }
  const entries: Entry[] = []
  const specs = extractCorrelationConfigSpecs(ctx.canvas)
  if (!specs.length || new Set(specs.map((s) => s.sourceId)).size !== specs.length)
    return { success: false, message: 'Select each source once.' }
  try {
    const plans = []
    for (const spec of specs) {
      const attrs = parseJsonArray(spec.attributesRaw)
      if (!spec.name || !attrs.ok || !spec.attributesRaw) throw Error('Missing correlation mapping')
      const prior = await current(client, spec.sourceId)
      plans.push({
        sourceId: spec.sourceId,
        prior,
        body: { id: prior.id, name: spec.name, attributeAssignments: attrs.value },
      })
    }
    for (const { sourceId, prior, body } of plans) {
      entries.push({ sourceId, prior })
      const res = await client.put(endpoint(sourceId), body)
      if (!res.ok) throw Error('Update failed')
    }
    return {
      success: true,
      message: 'Updated ' + entries.length + ' source mappings.',
      rollbackData: { entries },
    }
  } catch {
    return {
      success: false,
      message: 'Check the source ID, mapping and correlation permissions.',
      rollbackData: { entries },
    }
  }
}
export async function rollback(ctx: RollbackContext): Promise<RollbackResult> {
  const client = connect(ctx)
  if (!client) return { success: false, message: MISSING_CREDENTIAL_MESSAGE }
  const entries = (ctx.rollbackData as { entries?: Entry[] } | null)?.entries
  if (
    !Array.isArray(entries) ||
    !entries.length ||
    entries.some((e) => !validSource(e?.sourceId) || !readable(e.prior))
  )
    return { success: false, message: 'A source-specific correlation snapshot is required.' }
  for (const entry of entries) {
    const res = await client.put(endpoint(entry.sourceId), entry.prior)
    if (!res.ok) return { success: false, message: 'Unable to restore the prior correlation configuration.' }
  }
  return { success: true, message: 'Restored source correlation settings.' }
}
export async function healthCheck(ctx: HealthCheckContext): Promise<HealthCheckResult> {
  let healthy = false
  try {
    const client = connect(ctx)
    const specs = extractCorrelationConfigSpecs(ctx.canvas)
    if (client && specs.length) {
      for (const spec of specs) await current(client, spec.sourceId)
      healthy = true
    }
  } catch {}
  return {
    healthy,
    score: healthy ? 100 : 0,
    checks: [
      {
        name: 'Source correlation',
        passed: healthy,
        message: healthy ? 'Source mappings are readable.' : 'Check the source ID and API permissions.',
      },
    ],
  }
}
function stable(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']'
  return JSON.stringify(
    Object.keys(v)
      .sort()
      .map((k) => [k, stable((v as Record<string, unknown>)[k])]),
  )
}
export async function driftDetect(ctx: DriftContext): Promise<DriftResult> {
  const client = connect(ctx)
  const diffs: DriftResult['diffs'] = []
  const specs = extractCorrelationConfigSpecs(ctx.deployedConfig)
  if (!client || !specs.length) return { hasDrift: false, checked: false, diffs }
  let checked = true
  for (const spec of specs) {
    try {
      const live = await current(client, spec.sourceId)
      const attrs = parseJsonArray(spec.attributesRaw)
      if (!attrs.ok || !spec.attributesRaw) {
        checked = false
        continue
      }
      if (spec.name !== live.name)
        diffs.push({
          field: spec.sourceId + '.name',
          expected: spec.name,
          actual: live.name ?? null,
          severity: 'warning',
        })
      if (stable(attrs.value) !== stable(live.attributeAssignments ?? []))
        diffs.push({
          field: spec.name + '.attributes',
          expected: 'Declared assignments',
          actual: 'Mapping differs',
          severity: 'warning',
        })
    } catch {
      checked = false
    }
  }
  return { hasDrift: diffs.length > 0, checked, diffs }
}
