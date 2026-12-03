import { getHostUi } from '../host'

export type ConfirmationVariant = 'danger' | 'warning' | 'info'

export interface ConfirmationOptions {
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  variant?: ConfirmationVariant
}

export interface ConfirmationDialogContextValue {
  confirm: (options: ConfirmationOptions) => Promise<boolean>
}

const fallbackConfirmationContext: ConfirmationDialogContextValue = {
  confirm: (options) => {
    // eslint-disable-next-line no-console -- deliberate: this IS the fallback surface.
    console.warn(
      `[@veltrixsecops/app-sdk/ui] ConfirmationDialog is only available inside the Veltrix platform — ` +
        `"${options.title}" auto-resolved to "not confirmed" (fail closed).`,
    )
    return Promise.resolve(false)
  },
}

/**
 * useConfirmDialog — delegates to the platform's real confirmation dialog when running
 * inside Veltrix. Outside it, `confirm()` resolves to `false` (fails closed) rather than
 * throwing, so a guarded destructive action simply never proceeds instead of crashing.
 *
 * @example
 * const { confirm } = useConfirmDialog()
 * if (await confirm({ title: 'Delete index', message: 'This cannot be undone.', variant: 'danger' })) {
 *   await deleteIndex(id)
 * }
 */
export function useConfirmDialog(): ConfirmationDialogContextValue {
  const hostUseConfirmDialog = getHostUi<() => ConfirmationDialogContextValue>('useConfirmDialog')
  // eslint-disable-next-line react-hooks/rules-of-hooks -- see useToast's note above.
  if (hostUseConfirmDialog) return hostUseConfirmDialog()
  return fallbackConfirmationContext
}
