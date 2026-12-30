import { listInventory, addInventoryItem, updateInventoryItem } from '../client'

const withScheme = (endpoint: string): string =>
  /^https?:\/\//i.test(endpoint) ? endpoint : `https://${endpoint}`

/** Host portion of an endpoint URL (no scheme/path) — a component's hostname. */
export function hostFromEndpoint(endpoint: string): string {
  const trimmed = (endpoint || '').trim()
  if (!trimmed) return ''
  try {
    return new URL(withScheme(trimmed)).host
  } catch {
    return trimmed.replace(/^https?:\/\//i, '').replace(/[/?#].*$/, '')
  }
}

/**
 * Port portion of an endpoint URL — an explicit port if present, else the
 * scheme default (443 for https, 80 for http). The platform's component create
 * schema requires `port`, so a deploy target always needs one.
 */
export function portFromEndpoint(endpoint: string): string {
  const trimmed = (endpoint || '').trim()
  try {
    const url = new URL(withScheme(trimmed))
    if (url.port) return url.port
    return url.protocol === 'http:' ? '80' : '443'
  } catch {
    return '443'
  }
}

/**
 * Ensure a deploy-target Component exists for a just-saved connection. A
 * connection is only a credential; deploying requires a Component whose `type`
 * includes the app's componentType (the deploy engine reads its hostname for the
 * target and resolves the linked credential). Idempotent per (componentType,
 * environment): updates the matching target's host/credential link, else creates
 * one. Requires an endpoint (its host becomes the component hostname); a blank
 * endpoint is a no-op. Callers treat any failure as non-fatal.
 */
export async function ensureConnectionComponent(params: {
  componentType: string
  toolId?: string
  credentialId: string
  endpoint: string
  environmentId: string
  /** A consent callback must not silently reassign another connection's target. */
  preserveExisting?: boolean
}): Promise<void> {
  const hostname = hostFromEndpoint(params.endpoint)
  if (!hostname) {
    throw new Error('An endpoint is required to register a deploy target for this connection.')
  }
  const items = await listInventory()
  const existing = items.find(
    (c) =>
      (c.type ?? []).includes(params.componentType) &&
      (params.environmentId ? (c.tags ?? []).some((t) => t.id === params.environmentId) : true),
  )
  if (params.preserveExisting && existing && existing.credentialId !== params.credentialId) {
    throw new Error('This environment already has a deployment target. Its credential was left unchanged.')
  }
  const input = {
    hostname,
    port: portFromEndpoint(params.endpoint),
    type: [params.componentType],
    toolId: params.toolId,
    credentialId: params.credentialId,
    tagIds: params.environmentId ? [params.environmentId] : [],
  }
  if (existing) await updateInventoryItem(existing.id, input)
  else await addInventoryItem(input)
}
