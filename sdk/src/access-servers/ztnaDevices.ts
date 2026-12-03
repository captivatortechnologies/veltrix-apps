import type { ZtnaDeviceSummary } from './types'

/**
 * The one ZTNA provider type the platform operates itself (a managed Tailscale
 * tailnet). Only this type has live device status; other providers are reached
 * however that provider is configured.
 */
export const MANAGED_PROVIDER_TYPE = 'veltrix_managed'

/**
 * Tailscale derives a device name from the machine's hostname: lowercased, a
 * trailing `.local` dropped, other punctuation turned into hyphens. So
 * `splunk-sh1.babong.local` joins the tailnet as `splunk-sh1-babong`.
 */
export function tailscaleName(value: string): string {
  return value
    .toLowerCase()
    .replace(/\.local$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** The first DNS label: `sh1.tailnet.ts.net` gives `sh1`. */
export function firstLabel(value: string): string {
  return value.toLowerCase().split('.')[0]
}

/**
 * Finds the tailnet device of an access server by hostname, case-insensitively
 * and tolerant of Tailscale's renaming. A device `name` is often a MagicDNS
 * FQDN, so its first label is compared too.
 */
export function matchDevice(hostname: string, devices: ZtnaDeviceSummary[]): ZtnaDeviceSummary | null {
  const host = hostname.toLowerCase()
  const wanted = tailscaleName(hostname)
  return (
    devices.find((device) => {
      const deviceHostname = (device.hostname ?? '').toLowerCase()
      const deviceName = (device.name ?? '').toLowerCase()
      if (deviceHostname === host || deviceName === host || deviceName.startsWith(`${host}.`)) return true
      return (
        tailscaleName(deviceHostname) === wanted ||
        firstLabel(deviceName) === wanted ||
        tailscaleName(deviceName) === wanted
      )
    }) ?? null
  )
}

/** The address a server is reached at: its live tailnet IP when online, else `fallback`. */
export function reachableAddress(device: ZtnaDeviceSummary | null, fallback: string): string {
  return device?.online && device.addresses?.[0] ? device.addresses[0] : fallback
}
