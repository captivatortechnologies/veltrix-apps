import * as React from 'react'
import { getHostUi } from '../host'

// ---------------------------------------------------------------------------
// Tooltip
// ---------------------------------------------------------------------------

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right'

export interface TooltipProps {
  content?: React.ReactNode
  placement?: TooltipPlacement
  delayDuration?: number
  disabled?: boolean
  className?: string
  children: React.ReactNode
}

/**
 * Tooltip — delegates to the platform's real Tooltip at render time. The fallback uses the
 * browser's native `title` attribute (only works when `content` is plain text).
 */
export const Tooltip: React.FC<TooltipProps> = (props) => {
  const HostTooltip = getHostUi<React.FC<TooltipProps>>('Tooltip')
  if (HostTooltip) return <HostTooltip {...props} />

  const { content, disabled, className, children } = props
  const titleText = typeof content === 'string' ? content : undefined
  if (disabled || !titleText) return <>{children}</>
  return (
    <span className={className} title={titleText} style={{ display: 'inline-flex' }}>
      {children}
    </span>
  )
}
Tooltip.displayName = 'Tooltip'
