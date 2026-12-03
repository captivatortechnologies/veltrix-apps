import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// Select (controlled; onChange receives the new value string)
// ---------------------------------------------------------------------------

export type SelectSize = 'sm' | 'md' | 'lg'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectProps {
  options: SelectOption[]
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  label?: string
  error?: string
  helperText?: string
  size?: SelectSize
  disabled?: boolean
  fullWidth?: boolean
  className?: string
  id?: string
  name?: string
  'aria-label'?: string
}

/**
 * Select — delegates to the platform's real (WAI-ARIA listbox) Select at render time.
 * The fallback is a native `<select>` — functionally equivalent, visually plainer.
 *
 * @example
 * <Select label="Environment" value={env} onChange={setEnv} options={[{ value: 'prod', label: 'Production' }]} />
 */
export const Select: React.FC<SelectProps> = (props) => {
  const HostSelect = getHostUi<React.FC<SelectProps>>('Select')
  if (HostSelect) return <HostSelect {...props} />

  const { options, value, onChange, placeholder = 'Select…', label, error, helperText, disabled, fullWidth = true, id, name, className } = props
  const selectId = id ?? (label ? `vx-select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined)

  return (
    <div className={className} style={{ ...fallbackNote, width: fullWidth ? '100%' : undefined }}>
      {label && (
        <label htmlFor={selectId} style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
          {label}
        </label>
      )}
      <select
        id={selectId}
        name={name}
        aria-label={props['aria-label']}
        aria-invalid={!!error || undefined}
        disabled={disabled}
        value={value ?? ''}
        onChange={(event) => onChange?.(event.target.value)}
        style={{ width: '100%', padding: '6px 10px', borderRadius: 6, border: '1px solid #9ca3af' }}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" style={{ marginTop: 4, fontSize: 12, color: '#dc2626' }}>
          {error}
        </p>
      )}
      {helperText && !error && <p style={{ marginTop: 4, fontSize: 12, color: '#6b7280' }}>{helperText}</p>}
    </div>
  )
}
Select.displayName = 'Select'
