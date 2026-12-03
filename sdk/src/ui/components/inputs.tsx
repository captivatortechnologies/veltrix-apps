import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

export type InputSize = 'sm' | 'md' | 'lg'
export type InputVariant = 'default' | 'error' | 'success'

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string
  error?: string
  helperText?: string
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
  variant?: InputVariant
  inputSize?: InputSize
  isSuccess?: boolean
  fullWidth?: boolean
}

type InputComponent = React.ForwardRefExoticComponent<InputProps & React.RefAttributes<HTMLInputElement>>

/**
 * Input — delegates to the platform's real Input at render time.
 *
 * @example
 * <Input label="Index name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>((props, ref) => {
  const HostInput = getHostUi<InputComponent>('Input')
  if (HostInput) return <HostInput ref={ref} {...props} />

  const { label, error, helperText, leftIcon, rightIcon, fullWidth = true, id, style, ...rest } = props
  const inputId = id ?? (label ? `vx-input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined)

  return (
    <div style={{ ...fallbackNote, width: fullWidth ? '100%' : undefined }}>
      {label && (
        <label htmlFor={inputId} style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
          {label}
        </label>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {leftIcon}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={!!error || undefined}
          style={{ flex: 1, padding: '6px 10px', borderRadius: 6, border: '1px solid #9ca3af', ...style }}
          {...rest}
        />
        {rightIcon}
      </div>
      {error && (
        <p role="alert" style={{ marginTop: 4, fontSize: 12, color: '#dc2626' }}>
          {error}
        </p>
      )}
      {helperText && !error && <p style={{ marginTop: 4, fontSize: 12, color: '#6b7280' }}>{helperText}</p>}
    </div>
  )
})
Input.displayName = 'Input'

// ---------------------------------------------------------------------------
// Textarea
// ---------------------------------------------------------------------------

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  helperText?: string
  fullWidth?: boolean
}

type TextareaComponent = React.ForwardRefExoticComponent<TextareaProps & React.RefAttributes<HTMLTextAreaElement>>

/**
 * Textarea — delegates to the platform's real Textarea at render time.
 *
 * @example
 * <Textarea label="Description" helperText="Markdown is supported." />
 */
export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>((props, ref) => {
  const HostTextarea = getHostUi<TextareaComponent>('Textarea')
  if (HostTextarea) return <HostTextarea ref={ref} {...props} />

  const { label, error, helperText, fullWidth = true, id, rows = 4, style, ...rest } = props
  const textareaId = id ?? (label ? `vx-textarea-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined)

  return (
    <div style={{ ...fallbackNote, width: fullWidth ? '100%' : undefined }}>
      {label && (
        <label htmlFor={textareaId} style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        aria-invalid={!!error || undefined}
        style={{ width: '100%', padding: '6px 10px', borderRadius: 6, border: '1px solid #9ca3af', ...style }}
        {...rest}
      />
      {error && (
        <p role="alert" style={{ marginTop: 4, fontSize: 12, color: '#dc2626' }}>
          {error}
        </p>
      )}
      {helperText && !error && <p style={{ marginTop: 4, fontSize: 12, color: '#6b7280' }}>{helperText}</p>}
    </div>
  )
})
Textarea.displayName = 'Textarea'

// ---------------------------------------------------------------------------
// Checkbox
// ---------------------------------------------------------------------------

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode
  error?: string
  helperText?: string
}

type CheckboxComponent = React.ForwardRefExoticComponent<CheckboxProps & React.RefAttributes<HTMLInputElement>>

/**
 * Checkbox — delegates to the platform's real Checkbox at render time.
 *
 * @example
 * <Checkbox label="Enable drift detection" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
 */
export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>((props, ref) => {
  const HostCheckbox = getHostUi<CheckboxComponent>('Checkbox')
  if (HostCheckbox) return <HostCheckbox ref={ref} {...props} />

  const { label, error, helperText, id, disabled, ...rest } = props
  const generatedId = React.useId()
  const inputId = id ?? generatedId

  return (
    <div style={fallbackNote}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input ref={ref} id={inputId} type="checkbox" disabled={disabled} aria-invalid={!!error || undefined} {...rest} />
        {label && (
          <label htmlFor={inputId} style={{ fontSize: 13, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.6 : 1 }}>
            {label}
          </label>
        )}
      </div>
      {error && (
        <p role="alert" style={{ marginTop: 4, fontSize: 12, color: '#dc2626' }}>
          {error}
        </p>
      )}
      {helperText && !error && <p style={{ marginTop: 4, fontSize: 12, color: '#6b7280' }}>{helperText}</p>}
    </div>
  )
})
Checkbox.displayName = 'Checkbox'
