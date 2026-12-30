import type { HealthCheckContext, HealthCheckResult } from '@veltrixsecops/app-sdk'
import { buildMimecastClient, readMimecastSettings, resolveMimecastCredential } from '../../lib/mimecast'

import { extractWebSecurityPolicySpecs } from './validate'
import { savedPolicies, policyId, readPolicy } from './deploy'

export default async function healthCheck(ctx: HealthCheckContext): Promise<HealthCheckResult> {
  const checks: HealthCheckResult['checks'] = []
  const settings = readMimecastSettings(ctx.settings)
  const cred = resolveMimecastCredential(ctx.credential, settings)

  if (!cred) {
    checks.push({ name: 'credential', passed: false, message: 'No usable Mimecast credential configured' })
    return { healthy: false, score: 0, checks }
  }

  const client = buildMimecastClient(cred, settings)
  const start = Date.now()
  try {
    const prior = await savedPolicies(ctx)
    const specs = extractWebSecurityPolicySpecs(ctx.canvas)
    if (!specs.length) throw Error('No web policy selected')
    for (const spec of specs) {
      const id = policyId(spec, prior)
      if (!id) throw Error('A secure ID is required to check a web policy')
      await readPolicy(client, id)
    }
    checks.push({
      name: 'mimecast-web-security-policy',
      passed: true,
      message: 'Read selected policies',
      latencyMs: Date.now() - start,
    })
  } catch (e) {
    checks.push({
      name: 'mimecast-web-security-policy',
      passed: false,
      message: e instanceof Error ? e.message : 'Web policy read failed',
      latencyMs: Date.now() - start,
    })
  }
  const passed = checks.every((check) => check.passed)
  return { healthy: passed, score: passed ? 100 : 0, checks }
}
