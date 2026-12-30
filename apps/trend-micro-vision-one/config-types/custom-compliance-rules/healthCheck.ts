import type { HealthCheckContext, HealthCheckResult, HealthCheck } from '@veltrixsecops/app-sdk'
import { buildVisionOneClient } from '../../lib/visionOneApi'
import { readRule, targets } from './identity'

export default async function healthCheck(ctx: HealthCheckContext): Promise<HealthCheckResult> {
  const { component, credential, settings } = ctx
  const checks: HealthCheck[] = []

  if (!credential) {
    checks.push({ name: 'credential', passed: false, message: 'No credential attached to this connection.' })
    return { healthy: false, score: 0, checks }
  }

  const built = buildVisionOneClient(component?.hostname, credential, settings)
  if ('error' in built) {
    checks.push({ name: 'credential', passed: false, message: built.error })
    return { healthy: false, score: 0, checks }
  }
  const { client } = built

  const started = Date.now()
  try {
    const rules = await targets(ctx)
    for (const { id } of rules) await readRule(client, id)
    checks.push({
      name: 'custom_rules_readable',
      passed: true,
      message: 'Verified ' + rules.length + ' custom rule(s) by ID.',
      latencyMs: Date.now() - started,
    })
  } catch (error) {
    checks.push({
      name: 'custom_rules_readable',
      passed: false,
      message: `Trend Rule check failed: ${error instanceof Error ? error.message : 'error'}`,
      latencyMs: Date.now() - started,
    })
  }

  const passed = checks.filter((c) => c.passed).length
  return {
    healthy: passed === checks.length,
    score: checks.length ? Math.round((passed / checks.length) * 100) : 0,
    checks,
  }
}
