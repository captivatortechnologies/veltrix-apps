import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// Button
// ---------------------------------------------------------------------------

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'warning' | 'ghost' | 'link'
export type ButtonSize = 'sm' | 'md' | 'lg'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  isLoading?: boolean
  loadingText?: string
  fullWidth?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

type ButtonComponent = React.ForwardRefExoticComponent<ButtonProps & React.RefAttributes<HTMLButtonElement>>

/**
 * Button — delegates to the platform's real Button at render time.
 *
 * @example
 * <Button variant="primary" leftIcon={<RefreshIcon />} onClick={refresh}>Refresh</Button>
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>((props, ref) => {
  const HostButton = getHostUi<ButtonComponent>('Button')
  if (HostButton) return <HostButton ref={ref} {...props} />

  const {
    variant: _variant,
    size: _size,
    isLoading,
    loadingText,
    fullWidth,
    leftIcon,
    rightIcon,
    children,
    disabled,
    type,
    style,
    ...rest
  } = props

  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      style={{
        ...fallbackNote,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '6px 14px',
        borderRadius: 6,
        border: '1px solid currentColor',
        color: 'inherit',
        background: 'transparent',
        cursor: disabled || isLoading ? 'not-allowed' : 'pointer',
        width: fullWidth ? '100%' : undefined,
        opacity: disabled || isLoading ? 0.6 : 1,
        justifyContent: 'center',
        ...style,
      }}
      {...rest}
    >
      {leftIcon}
      {isLoading ? loadingText ?? children : children}
      {rightIcon}
    </button>
  )
})
Button.displayName = 'Button'
