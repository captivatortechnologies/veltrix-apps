import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl'

export interface ModalProps {
  /** Controls visibility. Renders nothing when `false`. */
  isOpen: boolean
  /** Called on backdrop click (unless disabled), Escape, and the X button. */
  onClose: () => void
  /** Heading rendered at the top of the modal. */
  title?: React.ReactNode
  /** Secondary line rendered under the title. */
  subtitle?: React.ReactNode
  /** Modal body. */
  children: React.ReactNode
  /** Optional footer content (e.g. action buttons), rendered in a tinted bar. */
  footer?: React.ReactNode
  size?: ModalSize
  /** When true, clicking the backdrop no longer closes the modal. */
  disableBackdropClose?: boolean
  /** When true, Escape no longer closes the modal. */
  disableEscapeClose?: boolean
  /** Hide the top-right close (X) button. */
  hideCloseButton?: boolean
  /** Accessible label for the close button. Defaults to "Close". */
  closeLabel?: string
  className?: string
}

const MODAL_MAX_WIDTH: Record<ModalSize, number> = { sm: 420, md: 520, lg: 680, xl: 896 }

/**
 * Modal — delegates to the platform's real Modal at render time: a coordinated
 * overlay shell with a `title` + `subtitle` header, a scrollable body, and an
 * optional `footer` action bar. The general-purpose sibling of {@link FormDialog}
 * (form) and the confirm dialog (yes/no) — use it for detail/wizard/picker
 * overlays. Selects and other popovers rendered inside it float above the body,
 * so their menus are never clipped. The fallback is a minimal, accessible,
 * non-throwing shell for local dev / tests.
 *
 * @example
 * <Modal isOpen={open} onClose={close} title="Choose a region" subtitle="Where should this live?"
 *   footer={<Button onClick={close}>Done</Button>}>
 *   <Select label="Region" options={regions} value={region} onChange={setRegion} />
 * </Modal>
 */
export const Modal: React.FC<ModalProps> = (props) => {
  const HostModal = getHostUi<React.FC<ModalProps>>('Modal')
  if (HostModal) return <HostModal {...props} />

  const {
    isOpen,
    onClose,
    title,
    subtitle,
    children,
    footer,
    size = 'md',
    disableBackdropClose = false,
    disableEscapeClose = false,
    hideCloseButton = false,
    closeLabel = 'Close',
    className,
  } = props

  React.useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !disableEscapeClose) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, disableEscapeClose, onClose])

  if (!isOpen) return null

  const hasHeader = title != null || subtitle != null || !hideCloseButton

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}
      onClick={disableBackdropClose ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        style={{ background: 'white', color: 'black', borderRadius: 8, width: '100%', maxWidth: MODAL_MAX_WIDTH[size], maxHeight: '80vh', overflow: 'auto', ...fallbackNote }}
        className={className}
        onClick={(event) => event.stopPropagation()}
      >
        {hasHeader && (
          <div style={{ padding: 16, borderBottom: '1px solid #d1d5db', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
            <div style={{ minWidth: 0 }}>
              {title != null && <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{title}</h3>}
              {subtitle != null && <p style={{ margin: '4px 0 0', fontSize: 13, color: '#6b7280' }}>{subtitle}</p>}
            </div>
            {!hideCloseButton && (
              <button type="button" onClick={onClose} aria-label={closeLabel} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, lineHeight: 1 }}>
                ×
              </button>
            )}
          </div>
        )}
        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>{children}</div>
        {footer != null && (
          <div style={{ padding: 16, borderTop: '1px solid #d1d5db', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>{footer}</div>
        )}
      </div>
    </div>
  )
}
Modal.displayName = 'Modal'
