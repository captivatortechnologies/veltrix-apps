import type { RollbackContext, RollbackResult } from '@veltrixsecops/app-sdk'
import { buildFleetUrl, buildAuthHeader, sendJson, FLEET_API_BASE } from '../../lib/fleetApi'
import { findTeamByName, type FleetTeam } from './_shared'

/**
 * Undo a team deploy from rollbackData.previous (written by deploy()): for each
 * entry, PATCH the prior team fields back, or DELETE the team we created (its
 * prior body was null). Fleet deletes teams by id via DELETE /api/v1/fleet/fleets/
 * {id} — verify the created id before removing it.
 * Verify against a live Fleet (fleetdm) instance.
 */
function priorBody(t: FleetTeam): Record<string, unknown> {
  return {
    name: t.name,
    description: t.description ?? '',
  }
}

export default async function rollback(ctx: RollbackContext): Promise<RollbackResult> {
  const { component, credential, connectivity, connectivityProvider } = ctx
  const data = (ctx.rollbackData ?? {}) as { previous?: Array<{ name: string; team: FleetTeam | null; createdId?: number }> }
  const previous = data.previous ?? []
  if (previous.length === 0) return { success: true, message: 'Nothing to roll back.' }

  if (!credential) {
    return { success: false, message: 'Missing credential for team rollback' }
  }

  const base = buildFleetUrl(component, connectivity, connectivityProvider)
  const headers = buildAuthHeader(credential)

  let restored = 0
  let deleted = 0
  try {
    for (const { name, team, createdId } of [...previous].reverse()) {
      if (team) {
        await sendJson('PATCH', `${base}${FLEET_API_BASE}/fleets/${team.id}`, headers, priorBody(team))
        restored++
      } else {
        const live = await findTeamByName(base, headers, name)
        if (live && live.id !== createdId) throw new Error('Cannot verify the created fleet ID. Manual review required.')
        if (live) {
          await sendJson('DELETE', `${base}${FLEET_API_BASE}/fleets/${live.id}`, headers)
          deleted++
        }
      }
    }
    return { success: true, message: `Rolled back teams: ${restored} restored, ${deleted} removed.` }
  } catch (error) {
    return { success: false, message: `Rollback failed: ${error instanceof Error ? error.message : 'Unknown error'}` }
  }
}
