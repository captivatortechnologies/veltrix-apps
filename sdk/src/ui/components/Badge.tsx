import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// Badge
// ---------------------------------------------------------------------------

export type BadgeVariant = 'default' | 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info'
export type BadgeSize = 'sm' | 'md' | 'lg'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  size?: BadgeSize
  rounded?: boolean
  dot?: boolean
}

const BADGE_FALLBACK_COLORS: Record<BadgeVariant, string> = {
  default: '#6b7280',
  primary: '#4f46e5',
  secondary: '#6b7280',
  success: '#16a34a',
  danger: '#dc2626',
  warning: '#d97706',
  info: '#0284c7',
}

/**
 * Badge — delegates to the platform's real Badge at render time.
 *
 * @example
 * <Badge variant={row.deployState === 'deployed' ? 'success' : 'warning'}>{row.deployState}</Badge>
 */
export const Badge: React.FC<BadgeProps> = ({ variant = 'default', size = 'md', rounded, dot, children, style, ...rest }) => {
  const HostBadge = getHostUi<React.FC<BadgeProps>>('Badge')
  if (HostBadge) return <HostBadge variant={variant} size={size} rounded={rounded} dot={dot} style={style} {...rest}>{children}</HostBadge>

  const color = BADGE_FALLBACK_COLORS[variant]
  const fontSize = size === 'sm' ? 11 : size === 'lg' ? 14 : 12
  return (
    <span
      style={{
        ...fallbackNote,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: size === 'sm' ? '1px 6px' : size === 'lg' ? '3px 10px' : '2px 8px',
        borderRadius: rounded ? 999 : 4,
        border: `1px solid ${color}`,
        color,
        fontSize,
        fontWeight: 500,
        ...style,
      }}
      {...rest}
    >
      {dot && <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: color }} />}
      {children}
    </span>
  )
}
Badge.displayName = 'Badge'
