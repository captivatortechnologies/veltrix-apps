import { describe, expect, it } from 'vitest'
import { matchDevice, reachableAddress, tailscaleName } from '../ztnaDevices'
import { isAppServer, resolveConfig, splitCsv } from '../serverUtils'
import type { ZtnaDeviceSummary } from '../types'

const device = (overrides: Partial<ZtnaDeviceSummary>): ZtnaDeviceSummary => ({
  id: 'd1',
  name: '',
  hostname: '',
  addresses: [],
  online: false,
  ...overrides,
})

describe('matchDevice', () => {
  it('matches the way Tailscale renames a host', () => {
    expect(tailscaleName('Splunk-SH1.babong.local')).toBe('splunk-sh1-babong')
    const renamed = device({ name: 'splunk-sh1-babong.tailnet.ts.net', hostname: 'splunk-sh1-babong' })
    expect(matchDevice('splunk-sh1.babong.local', [device({ id: 'other', hostname: 'idx9' }), renamed])).toBe(renamed)
  })

  it('matches a MagicDNS name by its first label, whatever the case', () => {
    const magic = device({ name: 'IDX1.tailnet.ts.net' })
    expect(matchDevice('idx1', [magic])).toBe(magic)
  })

  it('returns null when no device is this server', () => {
    expect(matchDevice('idx1', [device({ hostname: 'idx10', name: 'idx10.tailnet.ts.net' })])).toBeNull()
  })
})

describe('reachableAddress', () => {
  it('prefers the tailnet IP only while the device is online', () => {
    expect(reachableAddress(device({ online: true, addresses: ['100.64.0.1'] }), 'idx1')).toBe('100.64.0.1')
    expect(reachableAddress(device({ online: false, addresses: ['100.64.0.1'] }), 'idx1')).toBe('idx1')
    expect(reachableAddress(null, 'idx1')).toBe('idx1')
  })
})

describe('server helpers', () => {
  it('lists an untyped server for every app and a typed one only for a matching app', () => {
    const types = new Set(['indexer'])
    expect(isAppServer({ id: '1', hostname: 'a' }, types)).toBe(true)
    expect(isAppServer({ id: '2', hostname: 'b', type: ['indexer', 'firewall'] }, types)).toBe(true)
    expect(isAppServer({ id: '3', hostname: 'c', type: ['firewall'] }, types)).toBe(false)
  })

  it('splits a comma list and drops blanks', () => {
    expect(splitCsv(' a.example.com, ,b.example.com,')).toEqual(['a.example.com', 'b.example.com'])
  })

  it('applies product-neutral defaults a third app can rely on', () => {
    const config = resolveConfig({
      appId: 'acme-siem',
      appName: 'Acme SIEM',
      serverTypes: [{ value: 'collector', label: 'Collector' }],
      defaultPort: '9443',
    })
    expect(config).toMatchObject({
      productName: 'Acme SIEM',
      defaultType: 'collector',
      defaultSshUser: 'root',
      webUi: null,
      installHome: null,
      formDialogSize: 'md',
    })
    expect(config.copy.emptyDescription).toContain('Acme SIEM server')
    expect(JSON.stringify(config)).not.toMatch(/splunk/i)
  })

  it('sizes the dialog up and names the install directory when the app has one', () => {
    const config = resolveConfig({
      appId: 'x',
      appName: 'X',
      serverTypes: [],
      defaultPort: '1',
      installHome: { default: '/opt/x' },
    })
    expect(config.formDialogSize).toBe('lg')
    expect(config.installHome).toMatchObject({ label: 'Install directory', placeholder: '/opt/x' })
  })
})
