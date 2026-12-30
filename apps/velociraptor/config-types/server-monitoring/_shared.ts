// Shared helpers for the Velociraptor Server Monitoring config type (singleton:
// the set of SERVER_EVENT artifacts the server runs). VQL runs over the gRPC API
// (mutual TLS); see lib/velociraptorApi.ts for the reused runVQL transport seam.
//
// Velociraptor 0.77.6 returns an ArtifactCollectorArgs with a flat list of names.

import type { ComponentRef, ConnectivityRef, CredentialRef } from '@veltrixsecops/app-sdk'
import {
  createVelociraptorClient,
  resolveApiClientConfig,
  vqlQuote,
  type VelociraptorClient,
  type VqlRow,
} from '../../lib/velociraptorApi'

/** Fixed identity for the singleton server-monitoring config. */
export const SERVER_SCOPE = 'server'

// --- VQL ----------------

/**
 * Read the current server monitoring state.
 * `get_server_monitoring()` returns the ArtifactCollectorArgs as one value.
 */
export const GET_SERVER_MONITORING_VQL = 'SELECT get_server_monitoring() AS config FROM scope()'

/**
 * Set the whole server monitoring state from a JSON value.
 * `set_server_monitoring(value=<dict>)` replaces the ArtifactCollectorArgs,
 * and that `parse_json(data=<json>)` produces a value it accepts.
 */
export function setServerMonitoringVQL(valueJson: string): string {
  return `SELECT set_server_monitoring(value=parse_json(data=${vqlQuote(valueJson)})) AS config FROM scope()`
}

export interface ServerMonitoringConfig {
  artifacts?: string[]
  [key: string]: unknown
}

export function readServerMonitoring(rows: VqlRow[]): ServerMonitoringConfig | null {
  const value = rows[0]?.config ?? rows[0]?.Config
  if (rows.length !== 1 || !value || typeof value !== 'object' || Array.isArray(value)) return null
  const result = value as ServerMonitoringConfig
  if (result.artifacts !== undefined && (!Array.isArray(result.artifacts) ||
    !result.artifacts.every(name => typeof name === 'string' && name.trim()))) return null
  return result
}

export function liveServerArtifacts(config: ServerMonitoringConfig | null): string[] {
  return [...(config?.artifacts ?? [])]
}

export function buildServerMonitoring(
  current: ServerMonitoringConfig | null | undefined, artifacts: string[], enabled: boolean,
): ServerMonitoringConfig {
  return { ...current, artifacts: enabled ? [...artifacts] : [] }
}

export async function applyMonitoring(client: VelociraptorClient, desired: ServerMonitoringConfig, timeoutMs: number) {
  const rows = await client.runVQL(setServerMonitoringVQL(JSON.stringify(desired)), { timeoutMs })
  if (!rows[0]?.config) throw new Error('Server did not confirm monitoring update')
  const saved = readServerMonitoring(await client.runVQL(GET_SERVER_MONITORING_VQL, { timeoutMs }))
  if (!saved || JSON.stringify(liveServerArtifacts(saved).sort()) !== JSON.stringify(liveServerArtifacts(desired).sort())) {
    throw new Error('Unable to verify server monitoring update')
  }
}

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
