import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// StatsCard
// ---------------------------------------------------------------------------

export type StatsCardVariant = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info'

export interface StatsCardDelta {
  value: string
  direction: 'up' | 'down' | 'neutral'
  label?: string
}

export interface StatsCardProps {
  label: string
  value: React.ReactNode
  icon?: React.ReactNode
  delta?: StatsCardDelta
  variant?: StatsCardVariant
  isLoading?: boolean
  onClick?: () => void
  className?: string
}

const DELTA_FALLBACK_COLOR: Record<StatsCardDelta['direction'], string> = {
  up: '#16a34a',
  down: '#dc2626',
  neutral: '#6b7280',
}

/**
 * StatsCard — delegates to the platform's real StatsCard at render time.
 *
 * @example
 * <StatsCard label="Indexes" value={indexes.length} delta={{ value: '+2', direction: 'up' }} />
 */
export const StatsCard: React.FC<StatsCardProps> = (props) => {
  const HostStatsCard = getHostUi<React.FC<StatsCardProps>>('StatsCard')
  if (HostStatsCard) return <HostStatsCard {...props} />

  const { label, value, icon, delta, isLoading, onClick, className } = props
  const isClickable = Boolean(onClick)

  return (
    <div
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        isClickable
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onClick?.()
              }
            }
          : undefined
      }
      className={className}
      style={{
        ...fallbackNote,
        border: '1px solid #d1d5db',
        borderRadius: 8,
        padding: 16,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 12,
        cursor: isClickable ? 'pointer' : undefined,
      }}
    >
      <div style={{ minWidth: 0, flex: 1 }}>
        <p style={{ fontSize: 13, color: '#6b7280', margin: 0 }}>{label}</p>
        <p style={{ fontSize: 28, fontWeight: 700, margin: '4px 0 0' }}>{isLoading ? '…' : value}</p>
        {delta && !isLoading && (
          <p style={{ fontSize: 13, color: DELTA_FALLBACK_COLOR[delta.direction], margin: '4px 0 0' }}>
            {delta.value} {delta.label}
          </p>
        )}
      </div>
      {icon && <div aria-hidden="true">{icon}</div>}
    </div>
  )
}
StatsCard.displayName = 'StatsCard'
