import type {
  CanvasSnapshot,
  PipelineContext,
  ValidationResult,
  DeployContext,
  DeployResult,
  RollbackContext,
  RollbackResult,
  DriftContext,
  DriftResult,
  HealthCheckContext,
  HealthCheckResult,
} from '@veltrixsecops/app-sdk'
import { buildOktaClient, parseJson, type OktaClient } from '../../lib/okta'

type Link = { appId: string; sourceGroupId: string; targetGroupId: string }
type Mapping = Link & { id: string; status: string }
const valid = (link: Link) =>
  /^0oa[\w-]+$/.test(link.appId) &&
  /^00g[\w-]+$/.test(link.sourceGroupId) &&
  /^[\w-]{1,200}$/.test(link.targetGroupId)
const path = (link: Link) => '/apps/' + link.appId + '/group-push/mappings'
const links = (canvas: CanvasSnapshot): Link[] =>
  canvas.sections.map(({ fields: f }) => ({
    appId: String(f.appId ?? ''),
    sourceGroupId: String(f.sourceGroupId ?? ''),
    targetGroupId: String(f.targetGroupId ?? ''),
  }))
export async function validate(ctx: PipelineContext): Promise<ValidationResult> {
  const records = links(ctx.canvas)
  const good =
    records.length > 0 &&
    records.every(valid) &&
    new Set(records.map((r) => r.appId + '/' + r.sourceGroupId)).size === records.length
  return {
    valid: good,
    warnings: [],
    errors: good
      ? []
      : [
          {
            field: 'sourceGroupId',
            code: 'invalid_mapping',
            message:
              'Select unique application and source group pairs and enter existing downstream group IDs.',
          },
        ],
  }
}
async function find(client: OktaClient, link: Link) {
  if (!valid(link)) throw Error('Invalid mapping')
  const result = await client.getAll<Mapping>(path(link))
  if (!result.ok) throw Error('Mapping lookup failed')
  const matches = result.items.filter((m) => m.sourceGroupId === link.sourceGroupId)
  if (matches.length > 1) throw Error('Ambiguous source')
  return matches[0]
}
const matches = (live: Mapping, link: Link) =>
  live?.sourceGroupId === link.sourceGroupId &&
  live.targetGroupId === link.targetGroupId &&
  live.status === 'INACTIVE' &&
  /^[\w-]+$/.test(live.id)
export async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const b = buildOktaClient(ctx.component.hostname, ctx.credential, ctx.settings)
  if ('error' in b || !(await validate(ctx)).valid)
    return { success: false, message: 'Check credentials and mapping fields.' }
  const added: Array<Link & { id: string }> = []
  const rollbackData = { added, issuer: b.baseUrl }
  try {
    for (const link of links(ctx.canvas)) {
      const existing = await find(b.client, link)
      if (existing) {
        if (!matches(existing, link)) throw Error()
        continue
      }
      const assignment = await b.client.request(
        'GET',
        '/apps/' + link.appId + '/groups/' + link.sourceGroupId,
      )
      if (assignment.status !== 404) throw Error()
      const created = await b.client.request('POST', path(link), {
        body: { sourceGroupId: link.sourceGroupId, targetGroupId: link.targetGroupId, status: 'INACTIVE' },
      })
      const row = parseJson<Mapping>(created.body)
      if (!created.ok || !row || !matches(row, link)) throw Error()
      added.push({ ...link, id: row.id })
    }
    return { success: true, message: 'Inactive Group Push mappings verified.', rollbackData }
  } catch {
    return {
      success: false,
      message: 'Check Group Push availability, existing mappings and conflicting assignments.',
      rollbackData,
    }
  }
}
export async function rollback(ctx: RollbackContext): Promise<RollbackResult> {
  const b = buildOktaClient(ctx.component.hostname, ctx.credential, ctx.settings)
  const data = ctx.rollbackData as { issuer: string; added: Array<Link & { id: string }> }
  try {
    if ('error' in b || data?.issuer !== b.baseUrl || !Array.isArray(data.added)) throw Error()
    for (const link of [...data.added].reverse()) {
      const current = await find(b.client, link)
      if (!current) continue
      if (!matches(current, link) || current.id !== link.id) throw Error()
      const removed = await b.client.request('DELETE', path(link) + '/' + current.id, {
        query: { deleteTargetGroup: false },
      })
      if (!removed.ok && removed.status !== 404) throw Error()
    }
    return { success: true, message: 'Removed new mappings and retained downstream groups.' }
  } catch {
    return { success: false, message: 'Rollback stopped. Review changed or active mappings.' }
  }
}
async function check(ctx: HealthCheckContext | DriftContext, canvas: CanvasSnapshot): Promise<DriftResult> {
  const b = buildOktaClient(ctx.component.hostname, ctx.credential, ctx.settings)
  const diffs: DriftResult['diffs'] = []
  try {
    if ('error' in b || !canvas.sections.length) throw Error()
    for (const link of links(canvas)) {
      const current = await find(b.client, link)
      if (!matches(current, link))
        diffs.push({
          field: link.appId + '/' + link.sourceGroupId,
          expected: 'Inactive mapping to ' + link.targetGroupId,
          actual: current ? current.status + ' / ' + current.targetGroupId : 'missing',
          severity: 'critical',
        })
    }
    return { hasDrift: diffs.length > 0, diffs }
  } catch {
    return { hasDrift: false, diffs: [], checked: false }
  }
}
export const driftDetect = (ctx: DriftContext) => check(ctx, ctx.deployedConfig)
export const healthCheck = async (ctx: HealthCheckContext): Promise<HealthCheckResult> => {
  const r = await check(ctx, ctx.canvas)
  const healthy = r.checked !== false && !r.hasDrift
  return {
    healthy,
    score: healthy ? 100 : 0,
    checks: [
      {
        name: 'Group Push',
        passed: healthy,
        message: healthy ? 'Inactive mappings verified.' : 'Unverified or changed mapping.',
      },
    ],
  }
}
