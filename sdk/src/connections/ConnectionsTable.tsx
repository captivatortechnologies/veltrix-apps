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
import { needsAttention, useConnectionListView } from './useConnectionListView'
import type { SelectChoice, TestState } from './types'

function Endpoint({ value }: { value: string }) {
  const [notice, setNotice] = React.useState('')
  React.useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 2400)
    return () => clearTimeout(timer)
  }, [notice])
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setNotice('Copied')
    } catch {
      setNotice('Select the address to copy it manually.')
    }
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <span style={{ overflowWrap: 'anywhere', userSelect: 'all' }}>{value}</span>
      {navigator.clipboard && (
        <Button size="sm" variant="secondary" aria-label="Copy endpoint" onClick={() => void copy()}>Copy</Button>
      )}
      <span aria-live="polite" style={{ fontSize: 12 }}>{notice}</span>
    </div>
  )
}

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

  const container = React.useRef<HTMLDivElement>(null)
  const [compact, setCompact] = React.useState(false)
  React.useEffect(() => {
    if (!container.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < 960))
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [])
  const attention = connections.filter(needsAttention).length
  const noMatches = !isLoading && connections.length > 0 && view.totalItems === 0

  const columns: DataTableColumn<CredentialSummary>[] = [
    { key: 'name', header: 'Name', render: (row) => <strong>{row.name}</strong> },
    {
      key: 'environment',
      header: 'Environment',
      render: (row) =>
        row.tags && row.tags.length > 0 ? (
          <Badge variant="info" size="sm">
            {row.tags.map(tag => tag.name).join(', ')}
          </Badge>
        ) : (
          <Badge variant="warning" size="sm">
            No environment
          </Badge>
        ),
    },
    { key: 'username', header: usernameLabel, render: (row) => row.username || '—' },
    {
      key: 'auth',
      header: 'Auth',
      render: (row) => (
        <span style={{ whiteSpace: 'nowrap' }}><Badge variant={row.hasSecret ? 'success' : 'warning'} size="sm">
          {row.type === 'TOKEN' ? 'token' : 'password'}
          {row.hasSecret ? '' : ' · no secret'}
        </Badge></span>
      ),
    },
    { key: 'endpoint', header: 'Endpoint', render: (row) => row.endpoint ? <Endpoint key={row.endpoint} value={row.endpoint} /> : 'No endpoint' },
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
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8, minWidth: compact ? 0 : 210 }}>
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
    <div ref={container} style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
      {!isLoading && connections.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
          <strong role="status">{view.totalItems} of {connections.length} {connections.length === 1 ? 'connection' : 'connections'}</strong>
          {(attention > 0 || view.attentionOnly) && (
            <>
              <Button size="sm" variant={view.attentionOnly ? 'primary' : 'secondary'}
                aria-pressed={view.attentionOnly} onClick={() => view.setAttentionOnly(!view.attentionOnly)}>
                Needs setup ({attention})
              </Button>
              <span style={{ fontSize: 13 }}>Missing an environment, endpoint or secret</span>
            </>
          )}
        </div>
      )}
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
      {noMatches ? (
        <div style={{ textAlign: 'center', padding: 20 }}>
          <p>No matching connections.</p>
          <Button variant="secondary" onClick={view.clearFilters}>Reset filters</Button>
        </div>
      ) : compact && !isLoading && connections.length > 0 ? (
        <ul aria-label="Connections" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 14,
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))' }}>
          {view.pageRows.map((row) => (
            <li key={row.id} style={{ border: '1px solid #94a3b866', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <strong>{row.name}</strong>
              <dl style={{ margin: '14px 0', display: 'grid', gap: 10, fontSize: 14, paddingBottom: 14, borderBottom: '1px solid #94a3b844' }}>
                {columns.slice(1).filter(col => col.key !== 'actions').map(col => (
                  <div key={col.key} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between' }}>
                    <dt style={{ opacity: 0.8 }}>{col.header}</dt>
                    <dd style={{ margin: 0 }}>{col.render?.(row)}</dd>
                  </div>
                ))}
              </dl>
              <div style={{ marginTop: 'auto' }}>{columns.find(col => col.key === 'actions')?.render?.(row)}</div>
            </li>
          ))}
        </ul>
      ) : (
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
      )}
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
    </div>
  )
}
