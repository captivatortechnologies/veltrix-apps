import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// EmptyState
// ---------------------------------------------------------------------------

export interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}

/** EmptyState — delegates to the platform's real EmptyState at render time. */
export const EmptyState: React.FC<EmptyStateProps> = (props) => {
  const HostEmptyState = getHostUi<React.FC<EmptyStateProps>>('EmptyState')
  if (HostEmptyState) return <HostEmptyState {...props} />

  const { icon, title, description, action, className } = props
  return (
    <div className={className} style={{ ...fallbackNote, textAlign: 'center', padding: '32px 16px' }}>
      {icon && <div style={{ marginBottom: 12 }}>{icon}</div>}
      <p style={{ fontWeight: 600, marginBottom: description ? 4 : 0 }}>{title}</p>
      {description && <p style={{ fontSize: 13, color: '#6b7280', marginBottom: action ? 12 : 0 }}>{description}</p>}
      {action}
    </div>
  )
}
EmptyState.displayName = 'EmptyState'
