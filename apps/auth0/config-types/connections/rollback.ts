import type { RollbackContext, RollbackResult } from '@veltrixsecops/app-sdk'
import {
  resolveDomain,
  buildApiBase,
  fetchManagementToken,
  resolveClientCredentials,
  sendJson,
  deleteResource,
} from '../../lib/auth0Api'
import type { ConnectionUpdateBody } from './_shared'
import { enabledClients, reconcileClients } from './enabledClients'

/**
 * Undo a connections deploy from rollbackData.previous (written by deploy()): for
 * each entry, PATCH /api/v2/connections/{id} with the prior managed body (restore),
 * or — when the connection was newly created (prior null) — DELETE it. Applied over
 * the Auth0 Management API v2. Secret option keys were stripped from the snapshot,
 * so a restore never overwrites a live secret with its mask.
 */
export default async function rollback(ctx: RollbackContext): Promise<RollbackResult> {
  const { component, credential, connectivity, connectivityProvider } = ctx
  const data = (ctx.rollbackData ?? {}) as {
    previous?: Array<{ name: string; connectionId: string | null; prior: ConnectionUpdateBody | null }>
  }
  const previous = data.previous ?? []
  if (previous.length === 0) return { success: true, message: 'Nothing to roll back.' }

  const creds = resolveClientCredentials(credential)
  if (!creds) {
    return { success: false, message: 'Missing Client ID / Client Secret credential for Auth0 rollback' }
  }

  const domain = resolveDomain(component, connectivity, connectivityProvider)
  const base = buildApiBase(domain)

  let restored = 0
  let deleted = 0
  let skipped = 0
  try {
    const { accessToken } = await fetchManagementToken({ domain, clientId: creds.clientId, clientSecret: creds.clientSecret })

    for (const { connectionId, prior } of previous) {
      if (!connectionId) {
        skipped++
        continue
      }
      const path = `${base}/connections/${encodeURIComponent(connectionId)}`
      if (prior) {
        const { enabled_clients: clients, ...body } = prior
        if (Object.keys(body).length) await sendJson('PATCH', path, accessToken, body)
        if (clients) {
          const current = await enabledClients(base, connectionId, accessToken)
          await reconcileClients(base, connectionId, accessToken, current, clients)
        }
        restored++
      } else {
        await deleteResource(path, accessToken)
        deleted++
      }
    }
    return {
      success: true,
      message: `Rolled back connections: ${restored} restored, ${deleted} deleted${skipped ? `, ${skipped} skipped` : ''}.`,
    }
  } catch (error) {
    return { success: false, message: `Rollback failed: ${error instanceof Error ? error.message : 'Unknown error'}` }
  }
}
