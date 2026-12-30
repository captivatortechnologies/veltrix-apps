// Shared helpers for the Velociraptor Client Monitoring config type
// (deploy + rollback + drift + health). VQL runs over the gRPC API (mutual TLS);
// see lib/velociraptorApi.ts for the transport seam (the reused runVQL path).
//
// ClientEventTable carries a global ArtifactCollectorArgs and one per label.

import type { ComponentRef, ConnectivityRef, CredentialRef } from '@veltrixsecops/app-sdk'
import {
  createVelociraptorClient,
  resolveApiClientConfig,
  vqlQuote,
  type VelociraptorClient,
  type VqlRow,
} from '../../lib/velociraptorApi'

/** The sentinel label meaning "apply to every client" (the default event group). */
export const ALL_CLIENTS_LABEL = 'All'

/** True when a label targets all clients (empty or "all", case-insensitive). */
export function isAllClientsLabel(label: string): boolean {
  const l = String(label ?? '').trim().toLowerCase()
  return l === '' || l === 'all'
}

// --- VQL ----------------

/**
 * Read the current client monitoring state.
 * `get_client_monitoring()` returns the ClientEventTable as one value.
 */
export const GET_CLIENT_MONITORING_VQL = 'SELECT get_client_monitoring() AS config FROM scope()'

/**
 * Set the whole client monitoring state from a JSON value.
 * `set_client_monitoring(value=<dict>)` replaces the ClientEventTable, and
 * that `parse_json(data=<json>)` produces a value it accepts.
 */
export function setClientMonitoringVQL(valueJson: string): string {
  return `SELECT set_client_monitoring(value=parse_json(data=${vqlQuote(valueJson)})) AS config FROM scope()`
}

// --- ClientEventTable value shape (VERIFY the field names against a live server) -

/** A list of event-artifact names. VERIFY: the wrapper key is `artifacts`. */
export interface ArtifactList {
  artifacts?: string[]
  [key: string]: unknown
}

/** Per-label event group. VERIFY: keys `label` and `artifacts`. */
export interface LabelEvent {
  label?: string
  artifacts?: ArtifactList
  [key: string]: unknown
}

/**
 * The client monitoring config (ClientEventTable). `artifacts` holds the
 * "all clients" group and `label_events[]` holds the per-label groups.
 */
export interface ClientMonitoringConfig {
  artifacts?: ArtifactList
  label_events?: LabelEvent[]
  [key: string]: unknown
}

/** One authored label group parsed from a canvas item. */
export interface MonitoringGroup {
  label: string
  artifacts: string[]
  enabled: boolean
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((v) => String(v)).filter(Boolean) : []
}

/** Deep-clone a plain config via JSON round-trip (values are JSON-serialisable). */
function cloneConfig(config: ClientMonitoringConfig | null | undefined): ClientMonitoringConfig {
  if (!config || typeof config !== 'object') return {}
  try {
    return JSON.parse(JSON.stringify(config)) as ClientMonitoringConfig
  } catch {
    return {}
  }
}

/** Pull the config object out of a get_client_monitoring() row, tolerant of shape. */
export function readClientMonitoring(rows: VqlRow[]): ClientMonitoringConfig | null {
  const candidate = rows[0]?.config ?? rows[0]?.Config
  if (rows.length !== 1 || !candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return null
  const config = cloneConfig(candidate as ClientMonitoringConfig)
  if (!config.artifacts || (config.label_events !== undefined && !Array.isArray(config.label_events))) return null
  const labels = new Set<string>()
  for (const entry of config.label_events ?? []) {
    if (!entry || typeof entry.label !== 'string' || !entry.label.trim() || labels.has(entry.label)) return null
    labels.add(entry.label)
  }
  // Server-generated fields are rebuilt on save. They can include compiled queries
  // and the uint64 revision can exceed the precision of a JS number.
  delete config.version
  delete config.client_message
  for (const group of [config.artifacts, ...(config.label_events ?? []).map(entry=>entry.artifacts)]) {
    if (!group || typeof group !== 'object' || Array.isArray(group)) return null
    if (group.artifacts !== undefined && (!Array.isArray(group.artifacts) ||
        !group.artifacts.every(name=>typeof name === 'string' && name.trim()))) return null
    delete group.compiled_collector_args
  }
  return config
}

function monitoredGroups(config: ClientMonitoringConfig) {
  const groups = (config.label_events ?? []).map(entry => [entry.label, [...(entry.artifacts?.artifacts ?? [])].sort()])
  groups.sort((a,b)=>String(a[0]).localeCompare(String(b[0])))
  return JSON.stringify([[null,[...(config.artifacts?.artifacts ?? [])].sort()],...groups])
}

export async function applyMonitoring(client: VelociraptorClient, desired: ClientMonitoringConfig, timeoutMs: number) {
  const projected = readClientMonitoring([{config:desired}])
  if (!projected) throw new Error('Invalid client monitoring snapshot')
  const rows = await client.runVQL(setClientMonitoringVQL(JSON.stringify(projected)), {timeoutMs})
  if (!rows[0]?.config) throw new Error('Server did not confirm client monitoring update')
  const saved = readClientMonitoring(await client.runVQL(GET_CLIENT_MONITORING_VQL, {timeoutMs}))
  if (!saved || monitoredGroups(saved) !== monitoredGroups(projected)) throw new Error('Client monitoring verification failed')
}

/** The live artifact list for a given label group in a config (for drift/compare). */
export function liveArtifactsForLabel(config: ClientMonitoringConfig | null, label: string): string[] {
  if (!config) return []
  if (isAllClientsLabel(label)) return toStringArray(config.artifacts?.artifacts)
  const target = String(label).trim()
  const match = (config.label_events ?? []).find((e) => String(e.label ?? '').trim() === target)
  return toStringArray(match?.artifacts?.artifacts)
}

/**
 * Merge authored groups into the current config, producing the value to set.
 * Idempotent: the "all clients" group replaces the top-level artifact list; each
 * labelled group upserts its `label_events` entry. A disabled group is applied as
 * an empty list (its artifacts are removed) rather than deleted, so re-enabling
 * restores them from the canvas. Untouched label groups are preserved as-is.
 */
export function mergeClientMonitoring(
  current: ClientMonitoringConfig | null | undefined,
  groups: MonitoringGroup[],
): ClientMonitoringConfig {
  const config = cloneConfig(current)
  config.label_events = Array.isArray(config.label_events) ? config.label_events : []

  for (const group of groups) {
    const list = group.enabled ? group.artifacts : []
    if (isAllClientsLabel(group.label)) {
      config.artifacts = { ...(config.artifacts ?? {}), artifacts: list }
      continue
    }
    const target = group.label.trim()
    const idx = config.label_events.findIndex((e) => String(e.label ?? '').trim() === target)
    if (idx >= 0) {
      config.label_events[idx] = {
        ...config.label_events[idx],
        label: group.label,
        artifacts: { ...(config.label_events[idx].artifacts ?? {}), artifacts: list },
      }
    } else {
      config.label_events.push({ label: group.label, artifacts: { artifacts: list } })
    }
  }

  return config
}

// --- transport ----------------------------------------------------------------

/** Read the VQL timeout (seconds) from installation settings, defaulting to 30s. */
export function vqlTimeoutMs(settings: Record<string, unknown> | undefined): number {
  const raw = settings?.['vql_timeout_seconds']
  const seconds = typeof raw === 'number' ? raw : Number(raw)
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 30_000
}

/** Build a Velociraptor client (gRPC/mTLS) from the connection's api-client config. */
export async function buildClient(
  component: ComponentRef,
  credential: CredentialRef | null | undefined,
  connectivity: ConnectivityRef | null | undefined,
  settings: Record<string, unknown> | undefined,
): Promise<VelociraptorClient> {
  const config = resolveApiClientConfig(credential, component, connectivity)
  return createVelociraptorClient(config, { timeoutMs: vqlTimeoutMs(settings) })
}
