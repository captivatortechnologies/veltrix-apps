import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { testConnection, type InventoryItem, type TestConnectionResult } from '../client'
import { Alert, Badge, Button, Modal, useToast } from '../ui'
import { AppLink, CodeBlock, DescriptionList, Section, StatusLine, type DescriptionListItem } from '../ui/primitives'
import { STACK } from './layout'
import { commaList, errorMessage } from './serverUtils'
import { enrollDevice, type ZtnaEnrollResult } from './ztnaApi'
import { MANAGED_PROVIDER_TYPE, matchDevice, reachableAddress } from './ztnaDevices'
import type { AccessServerLookups } from './useAccessServersData'
import type { ZtnaDevicesState } from './useZtnaDevices'
import type { AccessServersConfig, ZtnaDeviceSummary } from './types'

const TAILSCALE_MACHINES_URL = 'https://login.tailscale.com/admin/machines'

export interface AccessServerDetailModalProps {
  isOpen: boolean
  onClose: () => void
  server: InventoryItem | null
  config: AccessServersConfig
  lookups: Pick<AccessServerLookups, 'connections' | 'providers'>
  ztna: Pick<ZtnaDevicesState, 'devices' | 'unavailableReason' | 'error'>
}

interface ConnectivityStatusProps {
  device: ZtnaDeviceSummary | null
  ztna: AccessServerDetailModalProps['ztna']
}

function ConnectivityStatus({ device, ztna }: ConnectivityStatusProps): React.ReactElement {
  const failure = ztna.unavailableReason ?? (ztna.devices ? null : ztna.error)
  if (failure) return <Alert variant="warning">Couldn't check connectivity status: {failure}</Alert>
  if (!ztna.devices) return <StatusLine tone="loading">Checking tailnet status…</StatusLine>
  if (!device) return <StatusLine>Not connected to the Veltrix network yet.</StatusLine>
  return (
    <>
      <StatusLine tone={device.online ? 'success' : 'neutral'}>{device.online ? 'Online' : 'Offline'}</StatusLine>
      <DescriptionList
        items={[
          { label: 'Tailnet IP', value: device.addresses?.[0] },
          { label: 'Last seen', value: device.lastSeen ? new Date(device.lastSeen).toLocaleString() : null },
        ]}
      />
    </>
  )
}

/**
 * Read-only detail view of one access server: its addressing and environment,
 * live tailnet connectivity, a connection test and the SSH command to reach
 * it. A server on the platform-managed ZTNA also gets a one-time Tailscale
 * enrollment script.
 */
export function AccessServerDetailModal({
  isOpen,
  onClose,
  server,
  config,
  lookups,
  ztna,
}: AccessServerDetailModalProps): React.ReactElement | null {
  const toast = useToast()
  const [isTesting, setIsTesting] = useState(false)
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null)
  const [isEnrolling, setIsEnrolling] = useState(false)
  const [enrollResult, setEnrollResult] = useState<ZtnaEnrollResult | null>(null)
  const [enrollError, setEnrollError] = useState<string | null>(null)

  const serverId = server?.id
  useEffect(() => {
    setTestResult(null)
    setEnrollResult(null)
    setEnrollError(null)
  }, [isOpen, serverId])

  const device = useMemo(
    () => (server && ztna.devices ? matchDevice(server.hostname, ztna.devices) : null),
    [server, ztna.devices],
  )

  const handleTest = useCallback(async () => {
    if (!server?.credentialId) return
    const host = reachableAddress(device, server.hostname)
    const endpoint = host && server.port ? `${host}:${server.port}` : host
    setIsTesting(true)
    try {
      setTestResult(await testConnection(config.appId, server.credentialId, endpoint ? { endpoint } : {}))
    } catch (caught) {
      setTestResult({ ok: false, message: errorMessage(caught) })
    } finally {
      setIsTesting(false)
    }
  }, [config.appId, device, server])

  const handleEnroll = useCallback(async () => {
    if (!server) return
    setIsEnrolling(true)
    setEnrollError(null)
    try {
      setEnrollResult(await enrollDevice(server.hostname))
      toast.success('Connect script generated — copy the install command now.')
    } catch (caught) {
      const message = errorMessage(caught)
      setEnrollError(message)
      toast.error(`Failed to generate connect script: ${message}`)
    } finally {
      setIsEnrolling(false)
    }
  }, [server, toast])

  if (!server) return null

  const { webUi, installHome } = config
  const provider = lookups.providers.find((candidate) => candidate.id === server.connectivityProviderId)
  const connection = lookups.connections.find((candidate) => candidate.id === server.credentialId)
  const isManaged = provider?.providerType === MANAGED_PROVIDER_TYPE
  const nameOrState = (name: string | undefined, id: string | null | undefined) => name ?? (id ? 'unknown' : 'None')

  const summary: DescriptionListItem[] = [
    { label: 'Hostname', value: server.hostname },
    { label: 'Management port', value: server.port },
    ...(webUi ? [{ label: 'Web UI port', value: server.webPort }] : []),
    { label: 'SSH user', value: server.sshUser },
    ...(installHome ? [{ label: installHome.label, value: server.splunkHome }] : []),
    { label: 'Type', value: commaList(server.type) },
    { label: 'Environment', value: server.tags?.[0]?.name },
    { label: 'Domains', value: commaList(server.domains) },
    { label: 'IP ranges', value: commaList(server.ipRanges) },
    { label: 'Connection', value: nameOrState(connection?.name, server.credentialId) },
    { label: 'ZTNA provider', value: nameOrState(provider?.name, server.connectivityProviderId) },
  ]

  // The SSH login is the server's OS account, not the connection's API user.
  // On the managed tailnet it goes through Tailscale SSH by device name;
  // otherwise it is plain ssh to the tailnet IP when online, else the hostname.
  const sshUser = server.sshUser?.trim() || config.defaultSshUser
  const sshCommand = isManaged
    ? `tailscale ssh ${sshUser}@${device?.name || server.hostname}`
    : `ssh ${sshUser}@${reachableAddress(device, server.hostname)}`

  const serviceHost = reachableAddress(device, device?.name || server.hostname)
  const managementUrl = `https://${serviceHost}:${server.port?.trim() || config.defaultPort}`
  const webUrl = webUi ? `${webUi.scheme}://${serviceHost}:${server.webPort?.trim() || webUi.defaultPort}` : null
  const services: DescriptionListItem[] = [
    ...(webUi && webUrl ? [{ label: webUi.label, value: <AppLink href={webUrl}>{webUrl}</AppLink> }] : []),
    { label: 'Management API', value: <AppLink href={managementUrl}>{managementUrl}</AppLink> },
  ]
  const servicesNote =
    'Reachable over the tailnet — open from a device connected to Tailscale that has access to this server.'

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`"${server.hostname}"`}
      subtitle="Access server details"
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <Section title="Server summary">
        <DescriptionList items={summary} />
      </Section>

      <Section title="Connectivity status">
        <div style={STACK}>
          <DescriptionList
            columns={1}
            items={[
              {
                label: 'ZTNA provider',
                value: (
                  <Badge variant={provider ? 'secondary' : 'warning'} size="sm">
                    {provider ? provider.name : 'none'}
                  </Badge>
                ),
              },
            ]}
          />
          <ConnectivityStatus device={device} ztna={ztna} />
        </div>
      </Section>

      <Section
        title="Ports & services"
        description={webUi?.note ? `${servicesNote} ${webUi.note}` : servicesNote}
        actions={
          server.credentialId ? (
            <Button variant="secondary" size="sm" onClick={() => void handleTest()} isLoading={isTesting}>
              Test connection
            </Button>
          ) : undefined
        }
      >
        <div style={STACK}>
          <DescriptionList columns={1} items={services} />
          {!server.credentialId && <StatusLine>Assign a Connection to test the management API.</StatusLine>}
          {testResult && (
            <Alert variant={testResult.ok ? 'success' : 'danger'} title={testResult.ok ? 'Connected' : 'Failed'}>
              {testResult.message}
              {testResult.latencyMs != null ? ` (${testResult.latencyMs} ms)` : null}
            </Alert>
          )}
        </div>
      </Section>

      {isManaged && (
        <Section
          title="Connect via Tailscale"
          description="Mint a fresh enrollment key, then run the install command below ON this server to join the Veltrix-managed tailnet."
          actions={
            <Button variant="secondary" size="sm" onClick={() => void handleEnroll()} isLoading={isEnrolling}>
              {enrollResult ? 'Regenerate' : 'Generate connect script'}
            </Button>
          }
        >
          {(enrollError || enrollResult) && (
            <div style={STACK}>
              {enrollError && <Alert variant="danger">{enrollError}</Alert>}
              {enrollResult && <Alert variant="warning">The key is shown once — copy it now.</Alert>}
              {enrollResult && <CodeBlock label="Install command" code={enrollResult.installCommands} wrap />}
            </div>
          )}
        </Section>
      )}

      <Section
        title="SSH access"
        description={
          isManaged
            ? "Tailscale SSH over the tailnet — no separate SSH key needed when Tailscale SSH is enabled on the server. The login user depends on the server's config; connect it to the tailnet first (see Connectivity status)."
            : "The login user depends on the server's own configuration."
        }
      >
        <div style={STACK}>
          <CodeBlock label="SSH command" code={sshCommand} wrap />
          {isManaged && (
            <AppLink href={`${TAILSCALE_MACHINES_URL}?q=${encodeURIComponent(server.hostname)}`}>
              Open in Tailscale (browser SSH)
            </AppLink>
          )}
        </div>
      </Section>
    </Modal>
  )
}
