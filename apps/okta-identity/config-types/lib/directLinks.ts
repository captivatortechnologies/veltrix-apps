import type {
  PipelineContext,
  ValidationResult,
  DeployContext,
  DeployResult,
  RollbackContext,
  RollbackResult,
  HealthCheckContext,
  HealthCheckResult,
  DriftContext,
  DriftResult,
  CanvasSnapshot,
} from '@veltrixsecops/app-sdk'
import { buildOktaClient, parseJson, type OktaClient } from '../../lib/okta'

type Kind = 'users' | 'grants'
type Pair = { appId: string; target: string }
type Change = Pair & { created: boolean; id: string; createdAt?: string }
type Remote = { id: string; scope?: string; scopeId?: string; issuer?: string; created?: string }
const validId = (id: string) => typeof id === 'string' && /^[a-zA-Z0-9_-]{4,100}$/.test(id)
const valid = (k: Kind, p: Pair) =>
  validId(p.appId) &&
  p.appId.startsWith('0oa') &&
  (k === 'users'
    ? validId(p.target) && p.target.startsWith('00u')
    : /^okta\.[a-zA-Z0-9.]+\.read$/.test(p.target))
const pairs = (k: Kind, c: CanvasSnapshot) =>
  c.sections.map((s) => ({
    appId: String(s.fields.appId ?? '').trim(),
    target: String(s.fields[k === 'users' ? 'userId' : 'scopeId'] ?? '').trim(),
  }))
const path = (k: Kind, p: Pair) => '/apps/' + p.appId + '/' + k
async function lookup(k: Kind, p: Pair, client: OktaClient, issuer: string) {
  if (!valid(k, p)) throw Error('Invalid reference')
  if (k === 'users') {
    const r = await client.request('GET', path(k, p) + '/' + p.target)
    if (r.status === 404) return null
    const user = parseJson<Remote>(r.body)
    if (!r.ok || user?.id !== p.target || !user.scope) throw Error('Unreadable assignment')
    return user
  }
  const grants = await client.getAll<Remote>(path(k, p))
  if (!grants.ok) throw Error('Unreadable grant')
  return grants.items.find((item) => item.scopeId === p.target && item.issuer === issuer) ?? null
}
export const validate =
  (k: Kind) =>
  async (ctx: PipelineContext): Promise<ValidationResult> => {
    const items = pairs(k, ctx.canvas)
    const errors: ValidationResult['errors'] = []
    const seen = new Set<string>()
    if (!items.length) errors.push({ field: 'sections', message: 'Add a link.', code: 'empty_canvas' })
    for (const p of items) {
      const key = p.appId + ':' + p.target
      if (!valid(k, p) || seen.has(key))
        errors.push({
          field: 'appId',
          message: 'Choose a unique application and ' + (k === 'users' ? 'user.' : 'read-only Okta scope.'),
          code: 'invalid_link',
        })
      seen.add(key)
    }
    return { valid: !errors.length, errors, warnings: [] }
  }
export const deploy =
  (k: Kind) =>
  async (ctx: DeployContext): Promise<DeployResult> => {
    const built = buildOktaClient(ctx.component.hostname, ctx.credential, ctx.settings)
    if ('error' in built) return { success: false, message: built.error }
    if (!(await validate(k)(ctx)).valid)
      return { success: false, message: 'Invalid link. Validate before deployment.' }
    const { client, baseUrl } = built
    const links: Change[] = []
    const rollbackData = { links, kind: k, issuer: baseUrl }
    try {
      for (const p of pairs(k, ctx.canvas)) {
        const prior = await lookup(k, p, client, baseUrl)
        if (prior) {
          if (k === 'users' && prior.scope !== 'USER') throw Error('Inherited access')
          links.push({ ...p, id: prior.id, created: false })
          continue
        }
        const res = await client.request('POST', path(k, p), {
          body: k === 'users' ? { id: p.target, scope: 'USER' } : { issuer: baseUrl, scopeId: p.target },
        })
        const created = parseJson<Remote>(res.body)
        if (
          !res.ok ||
          !created?.id ||
          !validId(created.id) ||
          (k === 'users'
            ? created.id !== p.target || created.scope !== 'USER'
            : created.scopeId !== p.target || created.issuer !== baseUrl)
        )
          throw Error('Unexpected response')
        links.push({ ...p, id: created.id, created: true, createdAt: created.created })
      }
      return { success: true, message: 'Verified ' + links.length + ' application links.', rollbackData }
    } catch {
      return {
        success: false,
        message:
          'Could not verify the link. Check inherited access, app requirements and permissions in Okta.',
        rollbackData,
      }
    }
  }
export const rollback =
  (k: Kind) =>
  async (ctx: RollbackContext): Promise<RollbackResult> => {
    const built = buildOktaClient(ctx.component.hostname, ctx.credential, ctx.settings)
    const undo = ctx.rollbackData as { links: Change[]; kind: string; issuer: string }
    if ('error' in built || undo?.kind !== k || undo.issuer !== built.baseUrl || !Array.isArray(undo.links))
      return { success: false, message: 'Missing or mismatched rollback record.' }
    try {
      for (const p of [...undo.links].reverse()) {
        if (p.created !== true) continue
        const current = await lookup(k, p, built.client, built.baseUrl)
        if (!current) continue
        if (
          (k === 'users' && !p.createdAt) ||
          !validId(p.id) ||
          current.id !== p.id ||
          (k === 'users' && current.scope !== 'USER') ||
          (p.createdAt && p.createdAt !== current.created)
        )
          throw Error('Changed since deployment')
        const r = await built.client.request('DELETE', path(k, p) + '/' + p.id)
        if (!r.ok && r.status !== 404) throw Error('Removal failed')
      }
      return { success: true, message: 'Reverted newly created links.' }
    } catch {
      return { success: false, message: 'Could not safely remove a changed or inaccessible link.' }
    }
  }
async function check(
  k: Kind,
  ctx: DriftContext | HealthCheckContext,
  canvas: CanvasSnapshot,
): Promise<DriftResult> {
  const built = buildOktaClient(ctx.component.hostname, ctx.credential, ctx.settings)
  if ('error' in built || !canvas.sections.length) return { checked: false, hasDrift: false, diffs: [] }
  const diffs: DriftResult['diffs'] = []
  try {
    for (const p of pairs(k, canvas)) {
      const live = await lookup(k, p, built.client, built.baseUrl)
      if (!live || (k === 'users' && live.scope !== 'USER'))
        diffs.push({
          field: p.appId + '/' + p.target,
          expected: 'direct',
          actual: live ? 'inherited' : 'missing',
          severity: 'critical',
        })
    }
    return { hasDrift: !!diffs.length, diffs }
  } catch {
    return { checked: false, hasDrift: false, diffs: [] }
  }
}
export const driftDetect = (k: Kind) => (ctx: DriftContext) => check(k, ctx, ctx.deployedConfig)
export const healthCheck =
  (k: Kind) =>
  async (ctx: HealthCheckContext): Promise<HealthCheckResult> => {
    const result = await check(k, ctx, ctx.canvas)
    const healthy = result.checked !== false && !result.hasDrift
    return {
      healthy,
      score: healthy ? 100 : 0,
      checks: [
        {
          name: 'Application links',
          passed: healthy,
          message: healthy ? 'All links verified.' : 'Missing, inherited or unreadable links.',
        },
      ],
    }
  }
