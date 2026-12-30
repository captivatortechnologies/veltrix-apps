import React, { useMemo } from 'react'
import type { InventoryItem } from '../client'
import {
  Badge,
  Button,
  DataTable,
  FilterBar,
  Pagination,
  SortSelect,
  type DataTableColumn,
  type FilterDefinition,
  type SortOption,
} from '../ui'
import { ConnectivityDot } from './ConnectivityDot'
import { INLINE, ROW_END, STACK, TAGS, TOOLBAR } from './layout'
import { EMPTY_VALUE, commaList } from './serverUtils'
import { PAGE_SIZE_OPTIONS, useAccessServerList } from './useAccessServerList'
import type { AccessServerLookups } from './useAccessServersData'
import type { AccessServersConfig, ConnectivityState } from './types'

const SORT_OPTIONS: SortOption[] = [
  { value: 'hostname', label: 'Hostname' },
  { value: 'environment', label: 'Environment' },
  { value: 'type', label: 'Type' },
]

const UNKNOWN = 'unknown'

export interface AccessServersTableProps {
  servers: InventoryItem[]
  lookups: AccessServerLookups
  config: AccessServersConfig
  isLoading: boolean
  /** The id of the server being removed, whose Remove button shows progress. */
  removingId: string | null
  /** Live status for a server on the managed tailnet; null when it has none to show. */
  connectivityOf: (server: InventoryItem) => ConnectivityState | null
  onView: (server: InventoryItem) => void
  onEdit: (server: InventoryItem) => void
  onRemove: (server: InventoryItem) => void
}

function MissingBadge(): React.ReactElement {
  return (
    <Badge variant="warning" size="sm">
      none
    </Badge>
  )
}

/** The searchable, filterable, sortable and paged list of access servers. */
export function AccessServersTable({
  servers,
  lookups,
  config,
  isLoading,
  removingId,
  connectivityOf,
  onView,
  onEdit,
  onRemove,
}: AccessServersTableProps): React.ReactElement {
  const list = useAccessServerList(servers)
  const { connections, providers, environments } = lookups

  const filters: FilterDefinition[] = [
    {
      key: 'environment',
      label: 'Environment',
      options: environments.map((environment) => ({ value: environment.id, label: environment.name })),
      value: list.environmentFilter,
      onChange: list.setEnvironmentFilter,
      alwaysVisible: true,
    },
    {
      key: 'type',
      label: 'Type',
      options: config.serverTypes,
      value: list.typeFilter,
      onChange: list.setTypeFilter,
      alwaysVisible: true,
    },
    {
      key: 'connectivity',
      label: 'Connectivity (ZTNA)',
      options: providers.map((provider) => ({ value: provider.id, label: provider.name })),
      value: list.providerFilter,
      onChange: list.setProviderFilter,
    },
  ]

  const columns = useMemo<DataTableColumn<InventoryItem>[]>(() => {
    const nameOf = (items: { id: string; name: string }[], id: string) =>
      items.find((item) => item.id === id)?.name ?? UNKNOWN

    return [
      {
        key: 'hostname',
        header: 'Hostname',
        render: (server) => (
          <Button
            variant="link"
            size="sm"
            onClick={() => onView(server)}
            aria-label={`View details for ${server.hostname}`}
          >
            {server.hostname}
          </Button>
        ),
      },
      {
        key: 'environment',
        header: 'Environment',
        render: (server) =>
          server.tags?.[0] ? (
            <Badge variant="info" size="sm">
              {server.tags[0].name}
            </Badge>
          ) : (
            <MissingBadge />
          ),
      },
      {
        key: 'type',
        header: 'Type',
        render: (server) =>
          server.type && server.type.length > 0 ? (
            <span style={TAGS}>
              {server.type.map((type) => (
                <Badge key={type} variant="secondary" size="sm">
                  {type}
                </Badge>
              ))}
            </span>
          ) : (
            EMPTY_VALUE
          ),
      },
      { key: 'domains', header: 'Domains', render: (server) => commaList(server.domains) },
      { key: 'ipRanges', header: 'IP ranges', render: (server) => commaList(server.ipRanges) },
      {
        key: 'connection',
        header: 'Connection',
        render: (server) =>
          server.credentialId ? (
            <Badge variant="secondary" size="sm">
              {nameOf(connections, server.credentialId)}
            </Badge>
          ) : (
            <MissingBadge />
          ),
      },
      {
        key: 'ztna',
        header: 'Connectivity (ZTNA)',
        render: (server) => {
          if (!server.connectivityProviderId) return EMPTY_VALUE
          const state = connectivityOf(server)
          return (
            <span style={INLINE}>
              {state && <ConnectivityDot state={state} />}
              <Badge variant="secondary" size="sm">
                {nameOf(providers, server.connectivityProviderId)}
              </Badge>
            </span>
          )
        },
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (server) => (
          <div style={ROW_END}>
            <Button variant="ghost" size="sm" onClick={() => onView(server)} aria-label={`View ${server.hostname}`}>
              View
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onEdit(server)} aria-label={`Edit ${server.hostname}`}>
              Edit
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onRemove(server)}
              isLoading={removingId === server.id}
              disabled={removingId !== null}
              aria-label={`Remove ${server.hostname}`}
            >
              Remove
            </Button>
          </div>
        ),
      },
    ]
  }, [connections, providers, connectivityOf, onView, onEdit, onRemove, removingId])

  return (
    <div style={STACK}>
      <div style={TOOLBAR}>
        <FilterBar
          search={{ value: list.search, onChange: list.setSearch, placeholder: 'Search access servers…' }}
          filters={filters}
          onClearAll={list.clearAll}
        />
        <SortSelect
          options={SORT_OPTIONS}
          value={list.sortField}
          direction={list.sortDirection}
          onChange={list.setSort}
        />
      </div>
      {servers.length > 0 && !isLoading && (
        <div style={TOOLBAR}>
          <span role="status">Showing {list.total} of {servers.length} access servers</span>
          {list.total < servers.length &&
            <Button variant="secondary" size="sm" onClick={list.clearAll}>Reset filters</Button>}
        </div>
      )}
      <DataTable
        columns={columns}
        data={list.rows}
        rowKey={(server) => server.id}
        isLoading={isLoading}
        emptyState={
          servers.length === 0
            ? { title: 'No access servers yet', description: config.copy.emptyDescription }
            : { title: 'No access servers match', description: 'Change the search or clear the filters.' }
        }
      />
      <Pagination
        page={list.page}
        pageSize={list.pageSize}
        totalItems={list.total}
        onPageChange={list.setPage}
        onPageSizeChange={list.setPageSize}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
      />
    </div>
  )
}
