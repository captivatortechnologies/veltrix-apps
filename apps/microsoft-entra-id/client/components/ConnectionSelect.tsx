import React from 'react'
import { Alert, AppLink, Select } from '@veltrixsecops/app-sdk/ui'
import type { EntraConnections } from '../hooks/useEntraConnections'

interface Props {
  id: string
  /** Names the control for assistive technology, e.g. "Report connection". */
  accessibleName: string
  source: EntraConnections
  value: string
  onChange: (credentialId: string) => void
}

/** The saved-connection picker shared by Reports and Operations, with its loading, error and empty states. */
export function ConnectionSelect({ id, accessibleName, source, value, onChange }: Props) {
  const { connections, error, isLoading } = source
  return (
    <>
      {error ? <Alert variant="danger" title="Connections could not be loaded">{error}</Alert> : null}
      {!isLoading && !error && connections.length === 0 ? (
        <Alert variant="info" title="No saved connection yet" action={<AppLink page="/connections">Add a connection</AppLink>}>
          Save a connection to your Microsoft Entra tenant first.
        </Alert>
      ) : null}
      <Select
        label="Connection"
        id={id}
        aria-label={accessibleName}
        placeholder={isLoading ? 'Loading connections…' : 'Select a connection'}
        disabled={isLoading || connections.length === 0}
        value={value}
        onChange={onChange}
        options={connections.map((connection) => ({ value: connection.id, label: connection.name }))}
      />
    </>
  )
}
