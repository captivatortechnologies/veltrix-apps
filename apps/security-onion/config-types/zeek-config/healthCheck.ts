import type { HealthCheckContext, HealthCheckResult, HealthCheck } from '@veltrixsecops/app-sdk'
import { buildSocUrl, probeSoc } from '../../lib/soConsole'

/** Checks console availability or the configured Connect API. */
export default async function healthCheck(ctx: HealthCheckContext): Promise<HealthCheckResult> {
  const { component, credential, connectivity, connectivityProvider } = ctx
  const checks: HealthCheck[] = []

  if (!credential) {
    checks.push({ name: 'credential', passed: false, message: 'No credential attached to this connection.' })
    return { healthy: false, score: 0, checks }
  }

  const base = buildSocUrl(component, connectivity, connectivityProvider)
  const started = Date.now()
  try {
    const res = await probeSoc(base, credential, ctx.settings, 8000)
    const passed = res.ok
    checks.push({
      name: 'soc_reachable',
      passed,
      message: res.message,
      latencyMs: Date.now() - started,
    })
  } catch (error) {
    checks.push({
      name: 'soc_reachable',
      passed: false,
      message: `SOC console unreachable: ${error instanceof Error ? error.message : 'error'}`,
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
