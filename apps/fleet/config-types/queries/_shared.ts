// Shared helpers for the Fleet saved-queries config type (deploy + driftDetect).
import { getJson, FLEET_API_BASE } from '../../lib/fleetApi'

/** Canvas platform choices — kept in sync with canvas.yaml / validate.ts. */
export const PLATFORMS = new Set(['all', 'linux', 'darwin', 'windows'])

/** A saved query as Fleet returns it from GET /api/v1/fleet/reports. */
export interface FleetQuery {
  id: number
  name: string
  query?: string
  description?: string
  interval?: number
  platform?: string
  observer_can_run?: boolean
}



/**
 * Fleet stores a query's platform as a comma-separated string ('' = all
 * platforms). The canvas offers a single choice, so 'all' maps to ''. Verify
 * multi-platform semantics against a live Fleet (fleetdm) instance.
 */
export function toFleetPlatform(value: unknown): string {
  const s = String(value ?? 'all').trim().toLowerCase()
  return s === 'all' || s === '' ? '' : s
}

/** observerCanRun ('yes'/'no' select, or a boolean) → boolean. */
export function normalizeObserverCanRun(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  const s = String(value ?? '').trim().toLowerCase()
  return s === 'yes' || s === 'true' || s === '1'
}

// Check every matching page before inferring absence.
export async function findQueryByName(
  base: string,
  headers: Record<string, string>,
  name: string,
): Promise<FleetQuery | null> {
  for (let page = 0; page < 100; page++) {
    const path = FLEET_API_BASE + '/reports?per_page=100&page=' + page + '&query=' + encodeURIComponent(name)
    const res = await getJson<{ reports: Array<FleetQuery & { fleet_id?: number | null }>; meta?: { has_next_results?: boolean } }>(base + path, headers)
    const rows = res?.reports
    if (!Array.isArray(rows) || rows.some(row => !row?.name || !Number.isSafeInteger(row.id) || row.id < 1))
      throw new Error('Invalid Fleet reports response')
    const item = rows.find(row => row.name === name && row.fleet_id == null)
    if (item) return item
    if (!(res.meta?.has_next_results ?? rows.length === 100)) return null
  }
  throw new Error('Fleet search did not finish')
}
