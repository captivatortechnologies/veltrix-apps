import type { HealthCheckContext, HealthCheckResult } from '@veltrixsecops/app-sdk'
import { buildOktaClient, oktaErrorMessage, parseJson } from '../../lib/okta'
import { findGroupByName, listOktaGroups, getCurrentMemberIds } from './deploy'
import { extractGroupSpecs, type LiveGroup } from './validate'

/**
 * Health check for group configuration:
 *   1. Okta API reachability + token validity (GET /org — proves the SSWS token
 *      is accepted and has admin read; 401/403 => token rejected)
 *   2. Every declared group still exists as an OKTA_GROUP in the org
 * Score is the percentage of passed checks (0-100).
 */
export default async function healthCheck(ctx: HealthCheckContext): Promise<HealthCheckResult> {
  const checks: HealthCheckResult['checks'] = []

  const built = buildOktaClient(ctx.component.hostname, ctx.credential, ctx.settings)
  if ('error' in built) {
    return {
      healthy: false,
      score: 0,
      checks: [{ name: 'okta_credential', passed: false, message: built.error }],
    }
  }
  const { client, baseUrl } = built

  // Check 1: API reachable and the SSWS token is accepted with admin read.
  // The list can lag a successful create. Verify the exact group returned by this
  // deployment, even if another group with the same display name is listed.
  const journal = (ctx as HealthCheckContext & { currentRollbackData?: { previousState?: unknown } })
    .currentRollbackData
  const writes = Array.isArray(journal?.previousState) ? journal.previousState : null
  let oktaGroups: LiveGroup[] = []
  const reachable = await timedCheck('okta_reachable', async () => {
    const res = await client.request('GET', '/org')
    if (res.status === 401 || res.status === 403) {
      throw new Error('Okta rejected the API token (SSWS token invalid or lacks admin read)')
    }
    if (!res.ok) throw new Error(oktaErrorMessage(res))
    // Prime the OKTA_GROUP list for the per-group checks below.
    if (!writes) oktaGroups = await listOktaGroups(client)
    return `Okta API reachable at ${baseUrl}`
  })
  checks.push(reachable)

  // Check 2..n: each declared group still exists as an OKTA_GROUP.
  if (reachable.passed) {
    const specs = extractGroupSpecs(ctx.canvas).filter((s) => s.name)
    for (const spec of specs) {
      checks.push(
        await timedCheck(`group:${spec.name}`, async () => {
          if (writes) {
            const entries = writes.filter((row) => row?.name === spec.name)
            const id = entries[0]?.id
            if (entries.length !== 1 || typeof id !== 'string' || !/^00g[a-zA-Z0-9]+$/.test(id))
              throw new Error('Missing or ambiguous group ID in this deployment.')
            const response = await client.request('GET', '/groups/' + id)
            const group = response.ok ? parseJson<LiveGroup>(response.body) : null
            if (group?.id !== id || group.type !== 'OKTA_GROUP' || group.profile?.name !== spec.name)
              throw new Error('Could not verify the deployed group ID, type and name.')
            if (spec.manageMembership) {
              // Membership reads can lag a successful PUT. Retry only the read,
              // and require the exact set even on the last attempt.
              for (const delay of [0, 250, 500, 1000, 1500]) {
                if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
                const users = await getCurrentMemberIds(client, id)
                if (
                  users &&
                  users.length === spec.memberUserIds.length &&
                  spec.memberUserIds.every((user) => users.includes(user))
                )
                  return 'Verified the deployed group and all managed members by ID.'
              }
              throw new Error('The managed group membership differs from the deployed user list.')
            }
            return 'Verified the deployed group by ID.'
          }
          const live = findGroupByName(oktaGroups, spec.name)
          if (!live) throw new Error(`Group "${spec.name}" does not exist as an OKTA_GROUP in the org`)
          return `Group "${spec.name}" is present`
        }),
      )
    }
  }

  const passedCount = checks.filter((c) => c.passed).length
  const score = Math.round((passedCount / checks.length) * 100)

  return {
    healthy: passedCount === checks.length,
    score,
    checks,
  }
}

async function timedCheck(name: string, fn: () => Promise<string>): Promise<HealthCheckResult['checks'][0]> {
  const start = Date.now()
  try {
    const message = await fn()
    return { name, passed: true, message, latencyMs: Date.now() - start }
  } catch (error) {
    return {
      name,
      passed: false,
      message: error instanceof Error ? error.message : 'Check failed',
      latencyMs: Date.now() - start,
    }
  }
}
