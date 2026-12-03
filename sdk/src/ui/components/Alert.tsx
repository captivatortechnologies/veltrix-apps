import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// Alert
// ---------------------------------------------------------------------------

export type AlertVariant = 'info' | 'success' | 'warning' | 'danger'

export interface AlertProps {
  /** Severity — drives color and default icon. Defaults to `info`. */
  variant?: AlertVariant
  /** Optional bold heading above the message. */
  title?: React.ReactNode
  /** The message body. */
  children?: React.ReactNode
  /** Override the default icon, or pass `false` to hide it. */
  icon?: React.ReactNode | false
  /** When provided, renders a dismiss (X) button that calls this. */
  onDismiss?: () => void
  /** Optional trailing action (e.g. a link or button). */
  action?: React.ReactNode
  className?: string
}

const ALERT_FALLBACK_COLORS: Record<AlertVariant, { bg: string; fg: string; border: string }> = {
  info: { bg: '#eff6ff', fg: '#1e40af', border: '#93c5fd' },
  success: { bg: '#ecfdf5', fg: '#065f46', border: '#6ee7b7' },
  warning: { bg: '#fffbeb', fg: '#92400e', border: '#fcd34d' },
  danger: { bg: '#fef2f2', fg: '#991b1b', border: '#fca5a5' },
}

/**
 * Alert — delegates to the platform's real Alert at render time: an inline,
 * static severity banner for warnings, errors, tips and success notices in the
 * page/form body. For transient pop-up notifications use {@link useToast}
 * instead (its `variant` supports the same `warning`/`error`/`success`/`info`).
 * The fallback is a minimal, accessible colored banner for local dev / tests.
 *
 * @example
 * <Alert variant="warning" title="Heads up">
 *   Distributed deployments need at least 3 indexers.
 * </Alert>
 */
export const Alert: React.FC<AlertProps> = (props) => {
  const HostAlert = getHostUi<React.FC<AlertProps>>('Alert')
  if (HostAlert) return <HostAlert {...props} />

  const { variant = 'info', title, children, icon, onDismiss, action, className } = props
  const c = ALERT_FALLBACK_COLORS[variant]
  const role = variant === 'danger' || variant === 'warning' ? 'alert' : 'status'

  return (
    <div
      role={role}
      className={className}
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        border: `1px solid ${c.border}`,
        background: c.bg,
        color: c.fg,
        borderRadius: 8,
        padding: '12px 16px',
        ...fallbackNote,
      }}
    >
      {icon !== false && icon != null && <span style={{ flexShrink: 0 }}>{icon}</span>}
      <div style={{ minWidth: 0, flex: 1 }}>
        {title != null && <p style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{title}</p>}
        {children != null && (
          <div style={{ fontSize: 14, marginTop: title != null ? 2 : 0 }}>{children}</div>
        )}
      </div>
      {action != null && <div style={{ flexShrink: 0 }}>{action}</div>}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          style={{ flexShrink: 0, background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', opacity: 0.7 }}
        >
          ×
        </button>
      )}
    </div>
  )
}
Alert.displayName = 'Alert'
