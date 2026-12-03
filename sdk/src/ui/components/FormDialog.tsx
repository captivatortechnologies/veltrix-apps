import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'
import { Button } from './Button'

// ---------------------------------------------------------------------------
// FormDialog
// ---------------------------------------------------------------------------

export type FormDialogSize = 'sm' | 'md' | 'lg'

export interface FormDialogProps {
  isOpen: boolean
  onClose: () => void
  title: string
  description?: string
  children: React.ReactNode
  onSubmit: () => void | Promise<void>
  submitText?: string
  cancelText?: string
  isSubmitting?: boolean
  error?: string | null
  size?: FormDialogSize
  disableBackdropClose?: boolean
  submitDisabled?: boolean
}

const FORM_DIALOG_MAX_WIDTH: Record<FormDialogSize, number> = { sm: 420, md: 520, lg: 680 }

/**
 * FormDialog — delegates to the platform's real FormDialog at render time. The fallback is
 * a minimal, accessible modal shell (role="dialog", Escape-to-close, backdrop click) without
 * the host's focus-trap polish.
 *
 * @example
 * <FormDialog isOpen={isOpen} onClose={close} title="Add index" onSubmit={handleSubmit}>
 *   <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} />
 * </FormDialog>
 */
export const FormDialog: React.FC<FormDialogProps> = (props) => {
  const HostFormDialog = getHostUi<React.FC<FormDialogProps>>('FormDialog')
  if (HostFormDialog) return <HostFormDialog {...props} />

  const {
    isOpen,
    onClose,
    title,
    description,
    children,
    onSubmit,
    submitText = 'Save',
    cancelText = 'Cancel',
    isSubmitting = false,
    error = null,
    size = 'md',
    disableBackdropClose = false,
    submitDisabled = false,
  } = props

  React.useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isSubmitting, onClose])

  if (!isOpen) return null

  const requestClose = () => {
    if (!isSubmitting) onClose()
  }

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}
      onClick={disableBackdropClose ? undefined : requestClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ background: 'white', color: 'black', borderRadius: 8, width: '100%', maxWidth: FORM_DIALOG_MAX_WIDTH[size], maxHeight: '80vh', overflow: 'auto', ...fallbackNote }}
        onClick={(event) => event.stopPropagation()}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void onSubmit()
          }}
        >
          <div style={{ padding: 16, borderBottom: '1px solid #d1d5db' }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{title}</h3>
            {description && <p style={{ margin: '4px 0 0', fontSize: 13, color: '#6b7280' }}>{description}</p>}
          </div>
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {error && (
              <p role="alert" style={{ margin: 0, fontSize: 13, color: '#dc2626' }}>
                {error}
              </p>
            )}
            {children}
          </div>
          <div style={{ padding: 16, borderTop: '1px solid #d1d5db', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button type="button" variant="secondary" onClick={requestClose} disabled={isSubmitting}>
              {cancelText}
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting} disabled={submitDisabled}>
              {submitText}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
FormDialog.displayName = 'FormDialog'
