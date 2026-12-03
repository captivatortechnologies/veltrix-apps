import type { EntraOperation, OperationField } from './operationDefinitions'

export type OperationAction = 'write' | 'delete'

export interface OperationConfirmation {
  title: string
  message: string
  confirmText: string
  variant: 'danger' | 'warning'
}

type OperationParams = Record<string, unknown>

/** Operations whose effect cannot be undone or restored: the user retypes the target before running one. */
const RETYPED_TARGET: Record<string, string> = { 'permanently-delete-directory-object': 'objectId' }

/** The app permission action the manifest requires for an operation: removing something needs `delete`. */
export const operationAction = (operation: Pick<EntraOperation, 'method'>): OperationAction => (operation.method === 'DELETE' ? 'delete' : 'write')

/** The field to retype before an irreversible operation, or undefined for every other operation. */
export function retypedTargetField(operation: Pick<EntraOperation, 'id' | 'fields'>): OperationField | undefined {
  const key = RETYPED_TARGET[operation.id]
  return key ? operation.fields.find((field) => field.key === key) : undefined
}

export function targetRetyped(operation: Pick<EntraOperation, 'id' | 'fields'>, params: OperationParams, typed: string): boolean {
  const field = retypedTargetField(operation)
  if (!field) return true
  const expected = String(params[field.key] ?? '').trim().toLowerCase()
  return expected !== '' && typed.trim().toLowerCase() === expected
}

function describeField(field: OperationField, value: unknown): string | null {
  if (value === undefined || value === null || value === '' || field.kind === 'json' || field.kind === 'boolean') return null
  if (field.kind !== 'ids') return `${field.label} ${String(value)}`
  try {
    const ids: unknown = typeof value === 'string' ? JSON.parse(value) : value
    return Array.isArray(ids) ? `${ids.length} ${ids.length === 1 ? 'entry' : 'entries'} in ${field.label}` : null
  } catch {
    return null
  }
}

/** What the operation will act on, read from the values the user entered. */
export function describeTarget(operation: Pick<EntraOperation, 'fields'>, params: OperationParams): string {
  const parts = operation.fields.map((field) => describeField(field, params[field.key])).filter((part): part is string => part !== null)
  return parts.length ? parts.join(', ') : 'the selected tenant'
}

export function operationConfirmation(operation: EntraOperation, connectionName: string, params: OperationParams): OperationConfirmation {
  const removes = operationAction(operation) === 'delete'
  return {
    title: `${operation.name}?`,
    message:
      `This runs on ${describeTarget(operation, params)}, in the tenant of the connection "${connectionName}". ` +
      `${operation.description} The request is sent to Microsoft Entra as soon as you confirm.`,
    confirmText: operation.name,
    variant: removes ? 'danger' : 'warning',
  }
}
