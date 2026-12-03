import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'
import { EmptyState } from './EmptyState'

// ---------------------------------------------------------------------------
// DataTable (generic)
// ---------------------------------------------------------------------------

export type DataTableAlign = 'left' | 'center' | 'right'
export type DataTableSortOrder = 'asc' | 'desc'

export interface DataTableSort {
  field: string
  order: DataTableSortOrder
}

export interface DataTableColumn<T> {
  key: string
  header: React.ReactNode
  render?: (row: T) => React.ReactNode
  sortable?: boolean
  align?: DataTableAlign
  width?: string
  className?: string
}

export interface DataTableEmptyState {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
}

export interface DataTablePaginationState {
  page: number
  pageSize: number
  total: number
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[]
  data: T[]
  rowKey: (row: T) => string
  isLoading?: boolean
  emptyState?: DataTableEmptyState
  sort?: DataTableSort
  onSortChange?: (sort: DataTableSort) => void
  pagination?: DataTablePaginationState
  onPageChange?: (page: number) => void
  onRowClick?: (row: T) => void
  rowActions?: (row: T) => React.ReactNode
  className?: string
}

type DataTableComponent = (<T>(props: DataTableProps<T>) => React.ReactElement) & { displayName?: string }

function FallbackDataTable<T>(props: DataTableProps<T>): React.ReactElement {
  const { columns, data, rowKey, isLoading, emptyState, onRowClick, rowActions, className } = props
  const showEmpty = !isLoading && data.length === 0

  return (
    <div className={className} style={fallbackNote}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} style={{ textAlign: column.align ?? 'left', padding: '8px 10px', borderBottom: '1px solid #d1d5db' }}>
                {column.header}
              </th>
            ))}
            {rowActions && <th style={{ padding: '8px 10px', borderBottom: '1px solid #d1d5db' }} />}
          </tr>
        </thead>
        <tbody>
          {isLoading && (
            <tr>
              <td colSpan={Math.max(columns.length + (rowActions ? 1 : 0), 1)} style={{ padding: '12px 10px' }}>
                Loading…
              </td>
            </tr>
          )}
          {showEmpty && (
            <tr>
              <td colSpan={Math.max(columns.length + (rowActions ? 1 : 0), 1)}>
                <EmptyState title={emptyState?.title ?? 'No data'} description={emptyState?.description} icon={emptyState?.icon} action={emptyState?.action} />
              </td>
            </tr>
          )}
          {!isLoading &&
            !showEmpty &&
            data.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                style={{ cursor: onRowClick ? 'pointer' : undefined, borderBottom: '1px solid #e5e7eb' }}
              >
                {columns.map((column) => (
                  <td key={column.key} style={{ textAlign: column.align ?? 'left', padding: '8px 10px' }}>
                    {column.render ? column.render(row) : String((row as Record<string, unknown>)[column.key] ?? '')}
                  </td>
                ))}
                {rowActions && (
                  <td style={{ padding: '8px 10px' }} onClick={(event) => event.stopPropagation()}>
                    {rowActions(row)}
                  </td>
                )}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * DataTable — delegates to the platform's real, server-driven DataTable at render time.
 *
 * @example
 * <DataTable
 *   columns={[{ key: 'name', header: 'Name' }, { key: 'deployState', header: 'Status', render: (r) => <Badge>{r.deployState}</Badge> }]}
 *   data={indexes}
 *   rowKey={(row) => row.id}
 * />
 */
export function DataTable<T>(props: DataTableProps<T>): React.ReactElement {
  const HostDataTable = getHostUi<DataTableComponent>('DataTable')
  if (HostDataTable) return <HostDataTable {...props} />
  return <FallbackDataTable {...props} />
}
