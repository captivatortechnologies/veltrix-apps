import * as React from 'react'
import { getHostUi } from '../host'

// ---------------------------------------------------------------------------
// Spinner
// ---------------------------------------------------------------------------

export type SpinnerSize = 'sm' | 'md' | 'lg'

export interface SpinnerProps {
  size?: SpinnerSize
  className?: string
  label?: string
}

const spinnerDiameter: Record<SpinnerSize, number> = { sm: 16, md: 24, lg: 32 }

/** Spinner — delegates to the platform's real Spinner at render time. */
export const Spinner: React.FC<SpinnerProps> = (props) => {
  const HostSpinner = getHostUi<React.FC<SpinnerProps>>('Spinner')
  if (HostSpinner) return <HostSpinner {...props} />

  const { size = 'md', className, label } = props
  const diameter = spinnerDiameter[size]
  return (
    <div className={className} role="status" aria-live="polite" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div
        aria-hidden="true"
        style={{
          width: diameter,
          height: diameter,
          borderRadius: '50%',
          border: '2px solid currentColor',
          borderTopColor: 'transparent',
          animation: 'vx-sdk-spin 0.8s linear infinite',
        }}
      />
      {label && <p style={{ marginTop: 8, fontSize: 12, color: '#6b7280' }}>{label}</p>}
      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{label || 'Loading'}</span>
      <style>{'@keyframes vx-sdk-spin { to { transform: rotate(360deg) } }'}</style>
    </div>
  )
}
Spinner.displayName = 'Spinner'
