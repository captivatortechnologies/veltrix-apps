import { organization, readOrg } from './organization'
import type { HealthCheckContext, HealthCheckResult, HealthCheck } from '@veltrixsecops/app-sdk'
import { resolveDomain, buildApiBase, fetchManagementToken, resolveClientCredentials, auth0Fetch, bearer } from '../../lib/auth0Api'

/**
 * Health for the branding config = Auth0 mints a Management API token for the
 * stored Machine-to-Machine credential and answers a read against the Branding
 * endpoint. Read-only: mint token → GET /api/v2/branding.
 */
export default async function healthCheck(ctx: HealthCheckContext): Promise<HealthCheckResult> {
  const { component, credential, connectivity, connectivityProvider } = ctx
  const checks: HealthCheck[] = []

  const creds = resolveClientCredentials(credential)
  if (!creds) {
    checks.push({ name: 'credential', passed: false, message: 'No Client ID / Client Secret attached to this connection.' })
    return { healthy: false, score: 0, checks }
  }

  const domain = resolveDomain(component, connectivity, connectivityProvider)
  const base = buildApiBase(domain)
  const started = Date.now()

  let accessToken: string
  try {
    accessToken = (await fetchManagementToken({ domain, clientId: creds.clientId, clientSecret: creds.clientSecret })).accessToken
    checks.push({ name: 'management_token', passed: true, message: 'Minted a Management API access token.', latencyMs: Date.now() - started })
  } catch (error) {
    checks.push({
      name: 'management_token',
      passed: false,
      message: `Could not mint a Management API token: ${error instanceof Error ? error.message : 'error'}`,
      latencyMs: Date.now() - started,
    })
    return { healthy: false, score: 0, checks }
  }

  const readStarted = Date.now()
  try {
    const fields = (ctx.canvas?.items ?? ctx.canvas?.sections)?.[0]?.fields
    const org = fields && organization(fields)
    if (org) {
      const live = (await readOrg(base, accessToken, org.id)).branding?.colors
      const passed = live?.primary === org.colors.primary && live.page_background === org.colors.page_background
      checks.push({ name: 'organization_colors', passed, message: passed ? 'Both colors match.' : 'Organization colors differ.' })
      return { healthy: passed, score: passed ? 100 : 50, checks }
    }
    const res = await auth0Fetch(`${base}/branding`, { headers: bearer(accessToken), timeoutMs: 8000 })
    const passed = res.ok
    checks.push({
      name: 'branding_readable',
      passed,
      message: passed ? `Management API reachable (HTTP ${res.status}).` : `Management API returned HTTP ${res.status}.`,
      latencyMs: Date.now() - readStarted,
    })
  } catch (error) {
    checks.push({
      name: 'branding_readable',
      passed: false,
      message: `Management API unreachable: ${error instanceof Error ? error.message : 'error'}`,
      latencyMs: Date.now() - readStarted,
    })
  }

  const passed = checks.filter((c) => c.passed).length
  return { healthy: passed === checks.length, score: checks.length ? Math.round((passed / checks.length) * 100) : 0, checks }
}
