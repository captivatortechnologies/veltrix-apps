import React, { useCallback, useMemo, useState } from 'react'
import { removeCredential, type CredentialSummary } from '../client'
import { Alert, Badge, Button, Card, CardBody, useConfirmDialog } from '../ui'
import { ConnectionFormDialog } from './ConnectionFormDialog'
import { ConnectionsHeaderActions } from './ConnectionsHeaderActions'
import { ConnectionsTable } from './ConnectionsTable'
import { OnboardingDialog } from './OnboardingDialog'
import { OnboardingPendingPanel } from './OnboardingPendingPanel'
import { connectionLabel } from './connectionUtils'
import { useConnectionForm } from './useConnectionForm'
import { useConnectionOnboarding } from './useConnectionOnboarding'
import { useConnectionPermissions } from './useConnectionPermissions'
import { useConnectionTests } from './useConnectionTests'
import { useConnectionsData } from './useConnectionsData'
import type { ConnectionsManagerProps } from './types'

export type { ConnectionsManagerProps, OnboardingDescriptorSummary } from './types'

/**
 * Reusable Connections manager: full credential CRUD (username/password or
 * token, plus the API endpoint each reaches), tied to an Environment, with a
 * per-row "Test connectivity" button that runs the app's own testConnection
 * handler. Every app renders this with its own `appName`/`appId` and auth labels;
 * the data (credentials) stays platform-owned. Secrets are write-only — set here,
 * never read back.
 */
export const ConnectionsManager: React.FC<ConnectionsManagerProps> = ({
  appName,
  appId,
  title = 'Connections',
  namePlaceholder = 'e.g. Production API',
  endpointPlaceholder = 'e.g. https://api.example.com',
  endpointHelper = 'API base URL / endpoint this connection reaches.',
  usernameLabel = 'Username',
  tokenLabel = 'API token',
  tokenUsernamePlaceholder = 'service account (optional)',
  passwordUsernamePlaceholder = 'e.g. svc_veltrix',
  usernameOptionalForToken = true,
  onboarding,
  onboardings,
  componentType,
}) => {
  const { confirm } = useConfirmDialog()
  const permissions = useConnectionPermissions()
  const authTypes = useMemo(
    () => [
      { value: 'password', label: 'Username & password' },
      { value: 'token', label: tokenLabel },
    ],
    [tokenLabel],
  )

  const { connections, environments, loadError, isLoading, reload } = useConnectionsData(appName)
  const [notice, setNotice] = useState<string | null>(null)
  // A failed action on a list that is still valid: reported above the table,
  // which stays as it was, until dismissed or a later action succeeds.
  const [actionError, setActionError] = useState<string | null>(null)
  const { tests, runTest } = useConnectionTests(appId)

  const reloadAfterSuccess = useCallback(async () => {
    setActionError(null)
    await reload()
  }, [reload])

  const formController = useConnectionForm({
    appName,
    componentType,
    onSaved: reloadAfterSuccess,
    onNotice: setNotice,
  })

  const onboardingController = useConnectionOnboarding({
    appId,
    appName,
    componentType,
    onboarding,
    onboardings,
    reload,
    onNotice: setNotice,
    onError: setActionError,
  })

  const handleRemove = async (row: CredentialSummary) => {
    const ok = await confirm({
      title: 'Remove connection',
      message: `Remove the connection "${row.name}"? This cannot be undone.`,
      confirmText: 'Remove',
      cancelText: 'Cancel',
      variant: 'danger',
    })
    if (!ok) return
    try {
      await removeCredential(row.id)
    } catch (e) {
      setActionError(`Couldn't remove "${connectionLabel(row)}": ${(e as Error).message}`)
      return
    }
    await reloadAfterSuccess()
  }

  return (
    <Card variant="bordered">
      <CardBody>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'start', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>{title}</h2>
          <ConnectionsHeaderActions
            isLoading={isLoading}
            descriptors={onboardingController.descriptors}
            permissions={permissions}
            onRefresh={() => void reloadAfterSuccess()}
            onConnect={onboardingController.open}
            onAdd={formController.openCreate}
          />
        </div>
        {notice ? (
          <div role="status" style={{ marginBottom: 12 }}>
            <Badge variant="success" size="sm">
              {notice}
            </Badge>
          </div>
        ) : null}
        {actionError ? (
          <div style={{ marginBottom: 12 }}>
            <Alert variant="danger" onDismiss={() => setActionError(null)}>
              {actionError}
            </Alert>
          </div>
        ) : null}
        {loadError ? (
          <div role="alert">
            <p>Failed to load connections: {loadError}</p>
            <Button variant="secondary" onClick={() => void reload()}>Retry</Button>
          </div>
        ) : (
          <ConnectionsTable
            connections={connections}
            environments={environments}
            isLoading={isLoading}
            usernameLabel={usernameLabel}
            authTypes={authTypes}
            tests={tests}
            canWrite={permissions.canWrite}
            canTest={permissions.canTest}
            onTest={(row) => void runTest(row)}
            onEdit={formController.openEdit}
            onRemove={(row) => void handleRemove(row)}
          />
        )}
      </CardBody>

      <ConnectionFormDialog
        controller={formController}
        environments={environments}
        authTypes={authTypes}
        labels={{
          namePlaceholder,
          endpointPlaceholder,
          endpointHelper,
          usernameLabel,
          tokenLabel,
          tokenUsernamePlaceholder,
          passwordUsernamePlaceholder,
          usernameOptionalForToken,
        }}
      />

      <OnboardingDialog
        controller={onboardingController}
        environments={environments}
        namePlaceholder={namePlaceholder}
      />

      {onboardingController.pendingFlow ? (
        <OnboardingPendingPanel
          pending={onboardingController.pendingFlow.pending}
          authorizeUrl={onboardingController.pendingFlow.authorizeUrl}
          status={onboardingController.completion.status}
          onVerifyNow={onboardingController.completion.verifyNow}
          onClose={onboardingController.dismissPendingFlow}
        />
      ) : null}
    </Card>
  )
}

export default ConnectionsManager

export { EnvironmentRequiredNotice, ENVIRONMENTS_PATH } from './EnvironmentRequiredNotice'
