import React, { useEffect } from 'react'
import type { ConnectivityState } from './types'

const STYLE_ID = 'vx-connectivity-dot-keyframes'
const HALO_CLASS = 'vx-connectivity-dot-halo'
const STYLE = `
@keyframes vxConnectivityPulse {
  0%   { transform: scale(0.6); opacity: 0.55; }
  70%  { transform: scale(2.4); opacity: 0; }
  100% { transform: scale(2.4); opacity: 0; }
}
.${HALO_CLASS} { animation: vxConnectivityPulse 1.8s ease-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .${HALO_CLASS} { animation: none; opacity: 0; }
}`

function ensureStyle(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = STYLE
  document.head.appendChild(style)
}

const COLOR: Record<ConnectivityState, string> = {
  online: 'rgb(var(--color-success-rgb, var(--color-success)))',
  offline: 'rgb(var(--color-danger-rgb, var(--color-danger)))',
  checking: 'rgb(var(--color-warning-rgb, var(--color-warning)))',
}

export const CONNECTIVITY_LABEL: Record<ConnectivityState, string> = {
  online: 'Online',
  offline: 'Offline',
  checking: 'Checking…',
}

export interface ConnectivityDotProps {
  state: ConnectivityState
  /** Tooltip and accessible name. Defaults to the state's name. */
  label?: string
  /** Outer diameter in px. Defaults to 10. */
  size?: number
}

/** A status dot: online pulses green, checking pulses amber, offline is a still red. */
export function ConnectivityDot({ state, label, size = 10 }: ConnectivityDotProps): React.ReactElement {
  useEffect(ensureStyle, [])

  const color = COLOR[state]
  const text = label ?? CONNECTIVITY_LABEL[state]
  const core = Math.max(4, Math.round(size * 0.7))

  return (
    <span
      role="img"
      aria-label={text}
      title={text}
      style={{
        position: 'relative',
        display: 'inline-flex',
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        flex: '0 0 auto',
      }}
    >
      {state !== 'offline' && (
        <span
          aria-hidden
          className={HALO_CLASS}
          style={{ position: 'absolute', width: size, height: size, borderRadius: '50%', background: color }}
        />
      )}
      <span
        aria-hidden
        style={{
          position: 'relative',
          width: core,
          height: core,
          borderRadius: '50%',
          background: color,
          boxShadow: '0 0 0 2px rgb(var(--color-surface-raised-rgb, var(--color-surface-raised)))',
        }}
      />
    </span>
  )
}
