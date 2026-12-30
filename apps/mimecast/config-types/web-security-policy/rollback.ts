import type { RollbackContext, RollbackResult } from '@veltrixsecops/app-sdk'
import {
  buildMimecastClient,
  mimecastErrorMessage,
  readMimecastSettings,
  resolveMimecastCredential,
  MISSING_CREDENTIAL_MESSAGE,
} from '../../lib/mimecast'
import { savePolicy, type RollbackEntry } from './deploy'

const DELETE = '/api/policy/webwhiteurl/delete-policy-with-targets'

export default async function rollback(ctx: RollbackContext): Promise<RollbackResult> {
  const settings = readMimecastSettings(ctx.settings)
  const cred = resolveMimecastCredential(ctx.credential, settings)
  if (!cred) return { success: false, message: MISSING_CREDENTIAL_MESSAGE }
  const client = buildMimecastClient(cred, settings)

  const data = ctx.rollbackData as { entries?: RollbackEntry[] } | undefined
  const entries = Array.isArray(data?.entries) ? data.entries : []
  const failures: string[] = []
  let restored = 0
  let deleted = 0

  for (const e of entries) {
    if (e.unchanged) continue
    try {
      if (!e.id) throw Error('Missing secure ID')
      if (e.existed) {
        if (!e.prior || e.prior.id !== e.id) throw Error('Missing a complete update snapshot for this policy')
        await savePolicy(client, e.prior)
        restored++
      } else {
        const del = await client.request(DELETE, { id: e.id }, { retryTransport: false })
        const row = del.data[0] as { deleted?: boolean; id?: string } | undefined
        if (!del.ok) throw Error(mimecastErrorMessage(del))
        if (!row?.deleted || row.id !== e.id) throw Error('Policy deletion not confirmed')
        deleted++
      }
    } catch (err) {
      failures.push(e.name + ' ' + (err instanceof Error ? err.message : 'rollback failed'))
    }
  }

  if (failures.length) {
    return { success: false, message: `Rollback had errors: ${failures.join('; ')}` }
  }
  return {
    success: true,
    message: `Rolled back web security policies: ${deleted} deleted, ${restored} restored`,
  }
}
