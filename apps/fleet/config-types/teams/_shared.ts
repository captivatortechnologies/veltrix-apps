// Shared helpers for the Fleet teams config type (deploy + driftDetect).
//
// NOTE: Teams is a Fleet Premium feature — on Fleet Free the /api/v1/fleet/fleets
// endpoints return 402/403 and deploy surfaces that as an error. Verify tier
// behaviour against a live Fleet (fleetdm) instance.
import { getJson, FLEET_API_BASE } from '../../lib/fleetApi'

/** A team as Fleet returns it from GET /api/v1/fleet/fleets. */
export interface FleetTeam {
  id: number
  name: string
  description?: string
}

// A failed list is never proof that a fleet is absent.
export function parseFleetList(value: unknown): FleetTeam[] {
  const fleets = (value as { fleets?: FleetTeam[] } | null)?.fleets
  if (!Array.isArray(fleets) || fleets.some(item => !Number.isSafeInteger(item?.id) || item.id < 1 || !item.name))
    throw new Error('Invalid Fleet list response')
  return fleets
}

export async function findTeamByName(base: string, headers: Record<string, string>, name: string): Promise<FleetTeam | null> {
  for (let page = 0; page < 100; page++) {
    const path = FLEET_API_BASE + '/fleets?per_page=100&page=' + page + '&query=' + encodeURIComponent(name)
    const res = await getJson<{ fleets: FleetTeam[]; meta?: { has_next_results?: boolean } }>(base + path, headers)
    const fleets = parseFleetList(res)
    const target = fleets.find(item => item.name === name)
    if (target) return target
    if (!(res.meta?.has_next_results ?? fleets.length === 100)) return null
  }
  throw new Error('Fleet search did not finish')
}
