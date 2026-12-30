import { parseFleetList } from './_shared'
import type { HealthCheckContext, HealthCheckResult, HealthCheck } from '@veltrixsecops/app-sdk'
import { buildFleetUrl, buildAuthHeader, fleetRequest, FLEET_API_BASE } from '../../lib/fleetApi'

// Check authenticated read access to the managed resource.
export default async function healthCheck(ctx: HealthCheckContext): Promise<HealthCheckResult> {
  const { component, credential, connectivity, connectivityProvider } = ctx
  const checks: HealthCheck[] = []

  if (!credential) {
    checks.push({ name: 'credential', passed: false, message: 'No credential attached to this connection.' })
    return { healthy: false, score: 0, checks }
  }

  const base = buildFleetUrl(component, connectivity, connectivityProvider)
  const headers = buildAuthHeader(credential)
  const started = Date.now()
  try {
    const res = await fleetRequest(`${base}${FLEET_API_BASE}/fleets?per_page=1`, { headers, timeoutMs: 8000 })
    const passed = res.ok && Array.isArray(parseFleetList(JSON.parse(res.body)))
    checks.push({
      name: 'fleet_reachable',
      passed,
      message: passed
        ? `Fleet server reachable (HTTP ${res.status}).`
        : `Fleet server returned HTTP ${res.status}.`,
      latencyMs: Date.now() - started,
    })
  } catch (error) {
    checks.push({
      name: 'fleet_reachable',
      passed: false,
      message: `Fleet server unreachable: ${error instanceof Error ? error.message : 'error'}`,
      latencyMs: Date.now() - started,
    })
  }

  const passed = checks.filter((c) => c.passed).length
  return { healthy: passed === checks.length, score: checks.length ? Math.round((passed / checks.length) * 100) : 0, checks }
}
