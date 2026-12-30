import type { PipelineContext, DeployContext, DeployResult } from '@veltrixsecops/app-sdk'
import {
  type MimecastClient,
  buildMimecastClient,
  mimecastErrorMessage,
  readMimecastSettings,
  resolveMimecastCredential,
  MISSING_CREDENTIAL_MESSAGE,
} from '../../lib/mimecast'
import validate, {
  extractWebSecurityPolicySpecs,
  urlIdentity,
  type LiveWebPolicy,
  type WebSecurityPolicySpec,
  type WebUrl,
} from './validate'

const CREATE = '/api/policy/webwhiteurl/create-policy-with-targets'
const GET_ONE = '/api/policy/webwhiteurl/get-policy-with-targets'
const UPDATE = '/api/policy/webwhiteurl/update-policy-with-targets'

export interface RollbackEntry {
  itemId?: string
  /** the policy description (its logical identity). */
  name: string
  unchanged?: boolean
  existed: boolean
  id?: string
  /** the update payload, so rollback can recreate the prior policy. */
  prior?: Record<string, unknown>
}

type TargetBlock = { type?: string; emailAddress?: string; emailDomain?: string; groupId?: string }

export function buildTarget(type: string, value: string): Record<string, unknown> {
  if (type === 'email_domain') return { type, emailDomain: value }
  if (type === 'individual_email_address') return { type, emailAddress: value }
  return { type: 'everyone' }
}

export function buildPayload(spec: WebSecurityPolicySpec): Record<string, unknown> {
  return {
    description: spec.description,
    urls: spec.urls.map((u) => ({ action: u.action, type: u.type, value: u.value })),
    policies: [
      {
        description: spec.description,
        enabled: spec.enabled,
        enforced: false,
        override: false,
        bidirectional: false,
        from: buildTarget(spec.fromType, spec.fromValue),
        to: buildTarget(spec.toType, spec.toValue),
      },
    ],
  }
}

function targetValue(b?: TargetBlock): string {
  if (!b) return 'everyone'
  if (b.type === 'email_domain') return `email_domain:${(b.emailDomain ?? '').toLowerCase()}`
  if (b.type === 'individual_email_address')
    return `individual_email_address:${(b.emailAddress ?? '').toLowerCase()}`
  return b.type ?? 'everyone'
}

function livePolicyDetail(live: LiveWebPolicy): { enabled: boolean; from?: TargetBlock; to?: TargetBlock } {
  const detail = live.policies?.[0]?.policy
  return { enabled: detail?.enabled ?? true, from: detail?.from, to: detail?.to }
}

function liveUrlSet(live: LiveWebPolicy): Set<string> {
  return new Set(
    (live.urls ?? []).map((u) =>
      urlIdentity({
        action: (u.action ?? '').toLowerCase(),
        type: (u.type ?? '').toLowerCase(),
        value: u.value ?? '',
      }),
    ),
  )
}

/** Keep secure IDs stable when editing a policy or rolling an edit back. */
export function snapshotLive(live: LiveWebPolicy): Record<string, unknown> {
  const target = live.policies?.[0]
  if (
    !live.id ||
    !live.description ||
    !Array.isArray(live.urls) ||
    live.policies?.length !== 1 ||
    !target?.id ||
    !target.policy?.from?.type ||
    !target.policy.to?.type ||
    typeof target.policy.enabled !== 'boolean'
  )
    throw Error('A complete single-target policy is required for a reversible update')
  return {
    id: live.id,
    description: live.description,
    urls: live.urls.map(({ action, type, value }) => ({ action, type, value })),
    policies: [{ ...target.policy, id: target.id }],
  }
}

export async function savedPolicies(ctx: PipelineContext): Promise<RollbackEntry[]> {
  const current = (ctx as { currentRollbackData?: unknown }).currentRollbackData
  const prev = current !== undefined ? { rollbackData: current }
    : await ctx.platform.getLatestDeployment(ctx.canvas.canvasId, { status: 'SUCCEEDED' })
  if (!prev) return []
  const entries = (prev.rollbackData as { entries?: RollbackEntry[] } | undefined)?.entries
  if (!Array.isArray(entries) || entries.some((row) => !row?.id || !row.name))
    throw Error('Missing secure policy IDs in the last deployment')
  return entries
}

export function policyId(spec: WebSecurityPolicySpec, entries: RollbackEntry[]) {
  const matches = entries.filter(
    (e) =>
      (spec.itemId && e.itemId === spec.itemId) || e.name.toLowerCase() === spec.description.toLowerCase(),
  )
  if (matches.length > 1 || (matches.length === 1 && spec.policyId && spec.policyId !== matches[0].id))
    throw Error('Conflicting web policy identity')
  return spec.policyId || matches[0]?.id
}

export async function readPolicy(client: MimecastClient, id: string) {
  const res = await client.request(GET_ONE, { id })
  if (!res.ok) throw Error('Web policy read failed: ' + mimecastErrorMessage(res))
  const row = res.data[0] as LiveWebPolicy | undefined
  if (res.data.length !== 1 || !row || row.id !== id)
    throw Error('Mimecast did not return the requested policy')
  snapshotLive(row)
  return row
}

export async function savePolicy(client: MimecastClient, body: Record<string, unknown>) {
  const res = await client.request(body.id ? UPDATE : CREATE, body, { retryTransport: false })
  if (!res.ok) throw Error(mimecastErrorMessage(res))
  const item = res.data[0] as { id?: string } | undefined
  if (res.data.length !== 1 || !item?.id || (body.id && item.id !== body.id))
    throw Error('Write could not be confirmed. Check the Mimecast policy ID before retrying.')
  return item.id
}

export default async function deploy(ctx: DeployContext): Promise<DeployResult> {
  const settings = readMimecastSettings(ctx.settings)
  const cred = resolveMimecastCredential(ctx.credential, settings)
  if (!cred) return { success: false, message: MISSING_CREDENTIAL_MESSAGE }
  const client = buildMimecastClient(cred, settings)
  const entries: RollbackEntry[] = []
  try {
    const specs = extractWebSecurityPolicySpecs(ctx.canvas)
    if (!specs.length || !validate(ctx).valid)
      throw Error('Resolve web security policy validation errors before deployment')
    const previous = await savedPolicies(ctx)
    const targets = specs.map((spec) => ({ spec, id: policyId(spec, previous) }))
    const ids = targets.flatMap((t) => (t.id ? [t.id] : []))
    if (new Set(ids).size !== ids.length) throw Error('Multiple items target the same web policy')
    if (previous.some((e) => !ids.includes(e.id!)))
      throw Error(
        'A previously managed policy is missing. Restore its item or explicitly retire the policy before deploying.',
      )
    const prepared = []
    for (const { spec, id } of targets) {
      const live = id ? await readPolicy(client, id) : undefined
      const body = buildPayload(spec)
      const prior = live ? snapshotLive(live) : undefined
      if (prior) {
        body.id = id
        const original = (prior.policies as Record<string, unknown>[])[0]
        const desired = (body.policies as Record<string, unknown>[])[0]
        body.policies = [
          {
            ...original,
            description: desired.description,
            enabled: desired.enabled,
            from: desired.from,
            to: desired.to,
          },
        ]
      }
      prepared.push({ spec, live, body, prior })
    }
    for (const { spec, live, body, prior } of prepared) {
      const unchanged = live && live.description === spec.description && definitionEquals(live, spec)
      const id = unchanged ? live.id : await savePolicy(client, body)
      entries.push({
        itemId: spec.itemId,
        name: spec.description,
        id,
        existed: !!live,
        prior,
        unchanged: !!unchanged,
      })
    }
    return {
      success: true,
      message: 'Verified or applied ' + entries.length + ' web policies',
      rollbackData: { entries },
    }
  } catch (e) {
    return {
      success: false,
      message: e instanceof Error ? e.message : 'Web policy deployment failed',
      rollbackData: { entries },
    }
  }
}
export function definitionEquals(live: LiveWebPolicy, spec: WebSecurityPolicySpec): boolean {
  const detail = livePolicyDetail(live)
  if (detail.enabled !== spec.enabled) return false
  if (targetValue(detail.from) !== targetValue(buildTarget(spec.fromType, spec.fromValue) as TargetBlock))
    return false
  if (targetValue(detail.to) !== targetValue(buildTarget(spec.toType, spec.toValue) as TargetBlock))
    return false
  const liveUrls = liveUrlSet(live)
  const desiredUrls = new Set(spec.urls.map((u: WebUrl) => urlIdentity(u)))
  if (liveUrls.size !== desiredUrls.size) return false
  for (const id of desiredUrls) if (!liveUrls.has(id)) return false
  return true
}
