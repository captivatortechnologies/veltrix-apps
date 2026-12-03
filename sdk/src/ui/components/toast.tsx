import { getHostUi } from '../host'

//
// Unlike the components above, these are HOOKS the host backs with real React
// context (ToastContext / ConfirmationDialogContext), whose providers the
// platform's root App.tsx mounts around the entire tree — including app
// pages, since they render inside the host's own React instance. So inside
// Veltrix these resolve to the real, working implementation with no extra
// wiring. Outside the platform (no host, or an older host) they degrade to a
// safe, non-throwing fallback instead of crashing: `toast()` logs to the
// console and `confirm()` resolves to `false` (fails closed — no destructive
// action proceeds without an explicit user confirmation the fallback cannot
// provide).
// ---------------------------------------------------------------------------

export type ToastVariant = 'success' | 'error' | 'warning' | 'info'

export interface ToastOptions {
  variant?: ToastVariant
  duration?: number
  action?: { label: string; onClick: () => void }
}

export interface Toast {
  id: string
  message: string
  variant: ToastVariant
  duration?: number
  action?: { label: string; onClick: () => void }
}

export interface ToastContextValue {
  toasts: Toast[]
  toast: (message: string, options?: ToastOptions) => string
  success: (message: string, duration?: number) => string
  error: (message: string, duration?: number) => string
  warning: (message: string, duration?: number) => string
  info: (message: string, duration?: number) => string
  promise: <T>(
    promise: Promise<T>,
    messages: { loading: string; success: string | ((data: T) => string); error: string | ((error: unknown) => string) },
  ) => Promise<T>
  dismiss: (id: string) => void
  dismissAll: () => void
}

function fallbackToast(message: string, options?: ToastOptions): string {
  // eslint-disable-next-line no-console -- deliberate: this IS the fallback surface.
  console.warn(`[@veltrixsecops/app-sdk/ui] Toast (${options?.variant ?? 'info'}): ${message}`)
  return 'fallback-toast'
}

const fallbackToastContext: ToastContextValue = {
  toasts: [],
  toast: fallbackToast,
  success: (message) => fallbackToast(message, { variant: 'success' }),
  error: (message) => fallbackToast(message, { variant: 'error' }),
  warning: (message) => fallbackToast(message, { variant: 'warning' }),
  info: (message) => fallbackToast(message, { variant: 'info' }),
  promise: (promise) => promise,
  dismiss: () => {},
  dismissAll: () => {},
}

/**
 * useToast — delegates to the platform's real toast system when running inside Veltrix.
 * Outside it, `toast()`/`success()`/etc. log to the console instead of throwing.
 *
 * @example
 * const toast = useToast()
 * toast.success('Index saved')
 */
export function useToast(): ToastContextValue {
  const hostUseToast = getHostUi<() => ToastContextValue>('useToast')
  // eslint-disable-next-line react-hooks/rules-of-hooks -- `hostUseToast` IS the real hook;
  // its presence is fixed for the app's lifetime (the host runtime installs once at boot),
  // so this never actually violates the "same hooks every render" invariant in practice.
  if (hostUseToast) return hostUseToast()
  return fallbackToastContext
}
