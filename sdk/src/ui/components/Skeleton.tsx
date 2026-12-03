import * as React from 'react'
import { getHostUi } from '../host'

// ---------------------------------------------------------------------------
// Skeleton (+ Text/Card)
// ---------------------------------------------------------------------------

export type SkeletonVariant = 'text' | 'circular' | 'rectangular'

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: SkeletonVariant
  width?: string | number
  height?: string | number
  animation?: 'pulse' | 'wave' | 'none'
}

const skeletonRadius: Record<SkeletonVariant, number | string> = { text: 4, circular: '50%', rectangular: 8 }

/** Skeleton — delegates to the platform's real Skeleton at render time. */
export const Skeleton: React.FC<SkeletonProps> = (props) => {
  const HostSkeleton = getHostUi<React.FC<SkeletonProps>>('Skeleton')
  if (HostSkeleton) return <HostSkeleton {...props} />

  const { variant = 'text', width, height, style, ...rest } = props
  return (
    <div
      aria-hidden="true"
      style={{
        background: '#e5e7eb',
        borderRadius: skeletonRadius[variant],
        width: width ?? (variant === 'text' ? '100%' : undefined),
        height: height ?? (variant === 'text' ? 14 : undefined),
        ...style,
      }}
      {...rest}
    />
  )
}
Skeleton.displayName = 'Skeleton'

export interface SkeletonTextProps {
  lines?: number
  width?: string | number
  lastLineWidth?: string | number
  className?: string
}

/** SkeletonText — a multi-line text skeleton, delegating to the platform's real one. */
export const SkeletonText: React.FC<SkeletonTextProps> = (props) => {
  const HostSkeletonText = getHostUi<React.FC<SkeletonTextProps>>('SkeletonText')
  if (HostSkeletonText) return <HostSkeletonText {...props} />

  const { lines = 3, width = '100%', lastLineWidth = '80%', className } = props
  return (
    <div className={className} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton key={index} variant="text" width={index === lines - 1 ? lastLineWidth : width} />
      ))}
    </div>
  )
}
SkeletonText.displayName = 'SkeletonText'

export interface SkeletonCardProps {
  hasAvatar?: boolean
  hasActions?: boolean
  className?: string
}

/** SkeletonCard — a card-shaped skeleton, delegating to the platform's real one. */
export const SkeletonCard: React.FC<SkeletonCardProps> = (props) => {
  const HostSkeletonCard = getHostUi<React.FC<SkeletonCardProps>>('SkeletonCard')
  if (HostSkeletonCard) return <HostSkeletonCard {...props} />

  const { hasAvatar, hasActions, className } = props
  return (
    <div className={className} style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 16 }}>
      <div style={{ display: 'flex', gap: 12 }}>
        {hasAvatar && <Skeleton variant="circular" width={40} height={40} />}
        <div style={{ flex: 1 }}>
          <Skeleton variant="text" width="60%" />
          <div style={{ marginTop: 8 }}>
            <SkeletonText lines={2} />
          </div>
        </div>
      </div>
      {hasActions && (
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <Skeleton variant="rectangular" width={72} height={30} />
          <Skeleton variant="rectangular" width={72} height={30} />
        </div>
      )}
    </div>
  )
}
SkeletonCard.displayName = 'SkeletonCard'
