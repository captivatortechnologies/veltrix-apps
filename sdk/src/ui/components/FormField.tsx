import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// FormField — generic label + control + error/hint wrapper
// ---------------------------------------------------------------------------

export interface FormFieldProps {
  label?: string
  htmlFor?: string
  error?: string
  hint?: string
  required?: boolean
  className?: string
  children: React.ReactNode
}

/**
 * FormField — wraps a custom control (not already self-labeling like Input/Select) with
 * the platform's label + error/hint visual language.
 *
 * @example
 * <FormField label="Allowed IP ranges" htmlFor="cidrs" hint="One CIDR block per line">
 *   <textarea id="cidrs" />
 * </FormField>
 */
export const FormField: React.FC<FormFieldProps> = (props) => {
  const HostFormField = getHostUi<React.FC<FormFieldProps>>('FormField')
  if (HostFormField) return <HostFormField {...props} />

  const { label, htmlFor, error, hint, required, className, children } = props
  return (
    <div className={className} style={fallbackNote}>
      {label && (
        <label htmlFor={htmlFor} style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
          {label}
          {required && (
            <span aria-hidden="true" style={{ color: '#dc2626', marginLeft: 2 }}>
              *
            </span>
          )}
        </label>
      )}
      {children}
      {error && (
        <p role="alert" style={{ marginTop: 4, fontSize: 12, color: '#dc2626' }}>
          {error}
        </p>
      )}
      {hint && !error && <p style={{ marginTop: 4, fontSize: 12, color: '#6b7280' }}>{hint}</p>}
    </div>
  )
}
FormField.displayName = 'FormField'
