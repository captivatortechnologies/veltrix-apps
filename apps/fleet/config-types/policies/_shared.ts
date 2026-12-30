// Shared helpers for the Fleet global-policies config type (deploy + driftDetect).
import { getJson, FLEET_API_BASE } from '../../lib/fleetApi'

/** Canvas platform choices — kept in sync with canvas.yaml / validate.ts. */
export const PLATFORMS = new Set(['all', 'linux', 'darwin', 'windows'])

/** A global policy as Fleet returns it from GET /api/v1/fleet/global/policies. */
export interface FleetPolicy {
  id: number
  name: string
  query?: string
  description?: string
  resolution?: string
  platform?: string
  critical?: boolean
}



/**
 * Fleet stores a policy's platform as a comma-separated string ('' = all
 * platforms). The canvas offers a single choice, so 'all' maps to ''. Verify
 * multi-platform semantics against a live Fleet (fleetdm) instance.
 */
export function toFleetPlatform(value: unknown): string {
  const s = String(value ?? 'all').trim().toLowerCase()
  return s === 'all' || s === '' ? '' : s
}

/** critical ('yes'/'no' select, or a boolean) → boolean (a Fleet Premium field). */
export function normalizeCritical(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  const s = String(value ?? '').trim().toLowerCase()
  return s === 'yes' || s === 'true' || s === '1'
}

// Check every matching page before inferring absence.
export async function findPolicyByName(
  base: string,
  headers: Record<string, string>,
  name: string,
): Promise<FleetPolicy | null> {
  for (let page = 0; page < 100; page++) {
    const path = FLEET_API_BASE + '/global/policies?per_page=100&page=' + page + '&query=' + encodeURIComponent(name)
    const res = await getJson<{ policies: Array<FleetPolicy & { fleet_id?: number | null }>; meta?: { has_next_results?: boolean } }>(base + path, headers)
    const rows = res?.policies
    if (!Array.isArray(rows) || rows.some(row => !row?.name || !Number.isSafeInteger(row.id) || row.id < 1))
      throw new Error('Invalid Fleet policies response')
    const item = rows.find(row => row.name === name && row.fleet_id == null)
    if (item) return item
    if (!(res.meta?.has_next_results ?? rows.length === 100)) return null
  }
  throw new Error('Fleet search did not finish')
}
