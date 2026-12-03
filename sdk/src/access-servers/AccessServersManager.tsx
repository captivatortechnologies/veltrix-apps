import React, { useCallback, useMemo, useState } from 'react'
import { removeInventoryItem, type InventoryItem } from '../client'
import { Alert, Button, Card, CardBody, useConfirmDialog } from '../ui'
import { PageHeader } from '../ui/primitives'
import { AccessServerDetailModal } from './AccessServerDetailModal'
import { AccessServerFormDialog } from './AccessServerFormDialog'
import { AccessServersTable } from './AccessServersTable'
import { STACK } from './layout'
import { errorMessage, resolveConfig } from './serverUtils'
import { useAccessServersData, type AccessServerLookups } from './useAccessServersData'
import { useZtnaDevices } from './useZtnaDevices'
import { MANAGED_PROVIDER_TYPE, matchDevice } from './ztnaDevices'
import type { AccessServersManagerProps, ConnectivityState } from './types'

/**
 * The Access Servers page of an app: the servers it deploys to, each with its
 * addressing, environment, the Connection used to reach it and the ZTNA
 * provider it is reached through. Backed by the platform's deployment targets
 * (components), so every app renders this with its own server types and ports.
 *
 * @example
 * <AccessServersManager
 *   appId="acme-siem"
 *   appName="Acme SIEM"
 *   serverTypes={[{ value: 'collector', label: 'Collector' }]}
 *   defaultPort="9443"
 * />
 */
export const AccessServersManager: React.FC<AccessServersManagerProps> = (props) => {
  const config = resolveConfig(props)
  const { confirm } = useConfirmDialog()
  const data = useAccessServersData(config.appName, config.serverTypes)
  const ztna = useZtnaDevices(props.devicePollIntervalMs)

  const [editing, setEditing] = useState<{ server: InventoryItem | null } | null>(null)
  const [viewing, setViewing] = useState<InventoryItem | null>(null)
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [removeError, setRemoveError] = useState<string | null>(null)

  const { servers, connections, providers, environments, reload, refreshLookups } = data
  const lookups = useMemo<AccessServerLookups>(
    () => ({ connections, providers, environments }),
    [connections, providers, environments],
  )

  const { devices, unavailableReason, refresh: refreshDevices } = ztna
  const isManaged = useCallback(
    (server: InventoryItem) =>
      providers.find((provider) => provider.id === server.connectivityProviderId)?.providerType ===
      MANAGED_PROVIDER_TYPE,
    [providers],
  )
  const connectivityOf = useCallback(
    (server: InventoryItem): ConnectivityState | null => {
      if (unavailableReason || !isManaged(server)) return null
      if (!devices) return 'checking'
      return matchDevice(server.hostname, devices)?.online ? 'online' : 'offline'
    },
    [devices, unavailableReason, isManaged],
  )

  const refresh = () => {
    refreshDevices()
    void reload()
  }

  // Connections, providers and environments may have been created on another
  // page since this one loaded, so every dialog opens on a fresh copy.
  const openCreate = () => {
    setEditing({ server: null })
    void refreshLookups()
  }
  const openEdit = useCallback(
    (server: InventoryItem) => {
      setEditing({ server })
      void refreshLookups()
    },
    [refreshLookups],
  )
  const openView = useCallback(
    (server: InventoryItem) => {
      setViewing(server)
      void refreshLookups()
      if (!unavailableReason) refreshDevices()
    },
    [refreshLookups, refreshDevices, unavailableReason],
  )
  const closeForm = useCallback(() => setEditing(null), [])
  const handleSaved = useCallback(async () => {
    setEditing(null)
    await reload()
  }, [reload])

  const handleRemove = useCallback(
    async (server: InventoryItem) => {
      const confirmed = await confirm({
        title: 'Remove access server',
        message: `Remove access server "${server.hostname}"? Configurations will no longer deploy to it. This cannot be undone.`,
        confirmText: 'Remove',
        cancelText: 'Cancel',
        variant: 'danger',
      })
      if (!confirmed) return
      setRemovingId(server.id)
      setRemoveError(null)
      try {
        await removeInventoryItem(server.id)
      } catch (caught) {
        setRemoveError(`Could not remove "${server.hostname}": ${errorMessage(caught)}`)
        return
      } finally {
        setRemovingId(null)
      }
      await reload()
    },
    [confirm, reload],
  )

  const showTable = data.hasLoaded || !data.loadError
  const missingLiveStatus = unavailableReason !== null && servers.some(isManaged)

  return (
    <>
      <PageHeader
        title={config.copy.title}
        description={config.copy.description}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={refresh} isLoading={data.isLoading}>
              Refresh
            </Button>
            <Button variant="primary" size="sm" onClick={openCreate} disabled={!data.hasLoaded}>
              Add access server
            </Button>
          </>
        }
      />
      <div style={STACK}>
        {data.loadError && (
          <Alert
            variant="danger"
            title="Failed to load access servers"
            action={
              <Button variant="secondary" size="sm" onClick={refresh}>
                Try again
              </Button>
            }
          >
            {data.loadError}
          </Alert>
        )}
        {removeError && (
          <Alert variant="danger" onDismiss={() => setRemoveError(null)}>
            {removeError}
          </Alert>
        )}
        {missingLiveStatus && (
          <Alert variant="warning" title="Live connectivity status is off">
            {unavailableReason} Select Refresh to check again.
          </Alert>
        )}
        {showTable && (
          <Card variant="bordered">
            <CardBody>
              <AccessServersTable
                servers={servers}
                lookups={lookups}
                config={config}
                isLoading={data.isLoading}
                removingId={removingId}
                connectivityOf={connectivityOf}
                onView={openView}
                onEdit={openEdit}
                onRemove={handleRemove}
              />
            </CardBody>
          </Card>
        )}
      </div>

      {editing && (
        <AccessServerFormDialog
          server={editing.server}
          config={config}
          lookups={lookups}
          onClose={closeForm}
          onSaved={handleSaved}
        />
      )}
      <AccessServerDetailModal
        isOpen={viewing !== null}
        onClose={() => setViewing(null)}
        server={viewing}
        config={config}
        lookups={lookups}
        ztna={ztna}
      />
    </>
  )
}

export default AccessServersManager
