import React from 'react'
import type { CredentialSummary, EnvironmentRef } from '../client'
import {
  Button,
  Badge,
  DataTable,
  FilterBar,
  SortSelect,
  Pagination,
  type DataTableColumn,
  type FilterDefinition,
  type SortOption,
} from '../ui'
import { ConnectionTestResult } from './ConnectionTestResult'
import { connectionLabel, visuallyHidden } from './connectionUtils'
import { useConnectionListView } from './useConnectionListView'
import type { SelectChoice, TestState } from './types'

export interface ConnectionsTableProps {
  connections: CredentialSummary[]
  environments: EnvironmentRef[]
  isLoading: boolean
  usernameLabel: string
  authTypes: SelectChoice[]
  tests: Record<string, TestState>
  /** Offer Edit and Remove on each row. */
  canWrite: boolean
  /** Offer Test on each row. */
  canTest: boolean
  onTest: (row: CredentialSummary) => void
  onEdit: (row: CredentialSummary) => void
  onRemove: (row: CredentialSummary) => void
}

/** The connections list: search, filters, sort, the table and its paging. */
export function ConnectionsTable({
  connections,
  environments,
  isLoading,
  usernameLabel,
  authTypes,
  tests,
  canWrite,
  canTest,
  onTest,
  onEdit,
  onRemove,
}: ConnectionsTableProps) {
  const view = useConnectionListView(connections)

  const columns: DataTableColumn<CredentialSummary>[] = [
    { key: 'name', header: 'Name', render: (row) => <strong>{row.name}</strong> },
    {
      key: 'environment',
      header: 'Environment',
      render: (row) =>
        row.tags && row.tags.length > 0 ? (
          <Badge variant="info" size="sm">
            {row.tags[0].name}
          </Badge>
        ) : (
          <Badge variant="warning" size="sm">
            none
          </Badge>
        ),
    },
    { key: 'username', header: usernameLabel, render: (row) => row.username || '—' },
    {
      key: 'auth',
      header: 'Auth',
      render: (row) => (
        <Badge variant={row.hasSecret ? 'success' : 'warning'} size="sm">
          {row.type === 'TOKEN' ? 'token' : 'password'}
          {row.hasSecret ? '' : ' · no secret'}
        </Badge>
      ),
    },
    { key: 'endpoint', header: 'Endpoint', render: (row) => row.endpoint || '—' },
  ]

  if (canWrite || canTest) {
    columns.push({
      key: 'actions',
      header: <span style={visuallyHidden}>Actions</span>,
      align: 'right',
      render: (row) => {
        const name = connectionLabel(row)
        const state = tests[row.id]
        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              {canTest ? (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Test ${name}`}
                  isLoading={!!state && 'loading' in state}
                  onClick={() => onTest(row)}
                >
                  Test
                </Button>
              ) : null}
              {canWrite ? (
                <>
                  <Button variant="ghost" size="sm" aria-label={`Edit ${name}`} onClick={() => onEdit(row)}>
                    Edit
                  </Button>
                  <Button variant="ghost" size="sm" aria-label={`Remove ${name}`} onClick={() => onRemove(row)}>
                    Remove
                  </Button>
                </>
              ) : null}
            </div>
            {canTest ? <ConnectionTestResult connectionName={name} state={state} /> : null}
          </div>
        )
      },
    })
  }

  const sortOptions: SortOption[] = [
    { value: 'name', label: 'Name' },
    { value: 'environment', label: 'Environment' },
    { value: 'username', label: usernameLabel },
  ]
  const filters: FilterDefinition[] = [
    {
      key: 'environment',
      label: 'Environment',
      options: environments.map((e) => ({ value: e.id, label: e.name })),
      value: view.environmentFilter,
      onChange: view.setEnvironmentFilter,
      alwaysVisible: true,
    },
    {
      key: 'authType',
      label: 'Auth method',
      options: authTypes,
      value: view.authTypeFilter,
      onChange: view.setAuthTypeFilter,
    },
  ]

  return (
    <>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}
      >
        <FilterBar
          search={{ value: view.search, onChange: view.setSearch, placeholder: 'Search connections…' }}
          filters={filters}
          onClearAll={view.clearFilters}
        />
        <SortSelect options={sortOptions} value={view.sortField} direction={view.sortDir} onChange={view.setSort} />
      </div>
      <DataTable
        columns={columns}
        data={view.pageRows}
        rowKey={(row) => row.id}
        isLoading={isLoading}
        emptyState={{
          title: 'No connections yet',
          description:
            'Add the credentials this app authenticates with (username/password or a token) and the endpoint they reach.',
        }}
      />
      <div style={{ marginTop: 12 }}>
        <Pagination
          page={view.page}
          pageSize={view.pageSize}
          totalItems={view.totalItems}
          onPageChange={view.setPage}
          onPageSizeChange={view.setPageSize}
          pageSizeOptions={[10, 25, 50]}
        />
      </div>
    </>
  )
}
