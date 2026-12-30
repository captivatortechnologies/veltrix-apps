import type { HealthCheckContext, HealthCheckResult, HealthCheck } from '@veltrixsecops/app-sdk'
import { buildCortexClient } from './cortexXdrApi'

/** Shared read-only asset group probe. A rate-limited response cannot establish health. */
export default async function healthCheck(ctx: HealthCheckContext): Promise<HealthCheckResult> {
  const { component, credential, settings } = ctx
  const checks: HealthCheck[] = []

  if (!credential) {
    checks.push({ name: 'credential', passed: false, message: 'No credential attached to this connection.' })
    return { healthy: false, score: 0, checks }
  }

  const built = buildCortexClient(component?.hostname, credential, settings)
  if ('error' in built) {
    checks.push({ name: 'credential', passed: false, message: built.error })
    return { healthy: false, score: 0, checks }
  }
  const { client } = built

  const started = Date.now()
  try {
    const res = await client.health()
    const authRejected = res.status === 401 || res.status === 403
    const passed = res.ok
    checks.push({
      name: 'cortex_reachable',
      passed,
      message: passed
        ? `Cortex XDR reachable (HTTP ${res.status}).`
        : res.status === 429
          ? 'Cortex XDR rate limit reached (HTTP 429). Retry the health check later.'
        : authRejected
          ? `Cortex XDR rejected the API key (HTTP ${res.status}) — check the key id, key and tenant scope.`
          : `Cortex XDR returned HTTP ${res.status}.`,
      latencyMs: Date.now() - started,
    })
  } catch (error) {
    checks.push({
      name: 'cortex_reachable',
      passed: false,
      message: `Cortex XDR unreachable: ${error instanceof Error ? error.message : 'error'}`,
      latencyMs: Date.now() - started,
    })
  }

  const passed = checks.filter((c) => c.passed).length
  return { healthy: passed === checks.length, score: checks.length ? Math.round((passed / checks.length) * 100) : 0, checks }
}
