import React, { useId } from 'react'
import { Button } from '../ui'
import type { ConnectionPermissions } from './useConnectionPermissions'
import type { OnboardingDescriptorSummary } from './types'

interface ConnectionsHeaderActionsProps {
  isLoading: boolean
  descriptors: OnboardingDescriptorSummary[]
  permissions: ConnectionPermissions
  onRefresh: () => void
  onConnect: (provider: string) => void
  onAdd: () => void
}

const READ_ONLY_REASON = 'You have read-only access to connections.'
const ADD_DENIED_REASON = "Your role can't add or edit connections manually."
const CONNECT_DENIED_REASON = "Your role can't connect accounts for this app."
const OAUTH_UNAVAILABLE_NOTE =
  "OAuth integration isn't available for this app — connect with a username/password or API token."

const noteStyle: React.CSSProperties = { margin: 0, fontSize: 12, textAlign: 'right', maxWidth: 420 }

/**
 * The card's entry points: Refresh, one "Connect …" button per onboarding
 * provider, and "Add connection". A control the user's role cannot use stays
 * visible but disabled, with its reason as visible text it is described by.
 */
export function ConnectionsHeaderActions({
  isLoading,
  descriptors,
  permissions,
  onRefresh,
  onConnect,
  onAdd,
}: ConnectionsHeaderActionsProps) {
  const baseId = useId()
  const hasConnect = descriptors.length > 0
  const addDenied = !permissions.canWrite
  const connectDenied = hasConnect && !permissions.canOnboard
  const readOnly = addDenied && (connectDenied || !hasConnect)

  const readOnlyId = `${baseId}-read-only`
  const addReasonId = readOnly ? readOnlyId : `${baseId}-add-denied`
  const connectReasonId = readOnly ? readOnlyId : `${baseId}-connect-denied`

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <Button variant="secondary" size="sm" onClick={onRefresh} isLoading={isLoading}>
          Refresh
        </Button>
        {descriptors.map((d, index) => (
          <Button
            key={d.provider}
            variant={index === 0 ? 'primary' : 'secondary'}
            size="sm"
            disabled={connectDenied}
            aria-describedby={connectDenied ? connectReasonId : undefined}
            onClick={() => onConnect(d.provider)}
          >
            {d.label}
          </Button>
        ))}
        <Button
          variant={hasConnect ? 'secondary' : 'primary'}
          size="sm"
          disabled={addDenied}
          aria-describedby={addDenied ? addReasonId : undefined}
          onClick={onAdd}
        >
          Add connection
        </Button>
      </div>
      {readOnly ? (
        <p id={readOnlyId} style={noteStyle}>
          {READ_ONLY_REASON}
        </p>
      ) : (
        <>
          {addDenied ? (
            <p id={addReasonId} style={noteStyle}>
              {ADD_DENIED_REASON}
            </p>
          ) : null}
          {connectDenied ? (
            <p id={connectReasonId} style={noteStyle}>
              {CONNECT_DENIED_REASON}
            </p>
          ) : null}
        </>
      )}
      {hasConnect ? null : <p style={noteStyle}>{OAUTH_UNAVAILABLE_NOTE}</p>}
    </div>
  )
}
