import { useCallback, useEffect, useMemo, useState } from 'react'
import type { InventoryItem } from '../client'
import type { SortDirection } from '../ui'

export type AccessServerSortField = 'hostname' | 'environment' | 'type'

export const PAGE_SIZE_OPTIONS = [10, 25, 50]

export interface AccessServerListView {
  search: string
  setSearch: (value: string) => void
  environmentFilter: string | null
  setEnvironmentFilter: (value: string | null) => void
  typeFilter: string | null
  setTypeFilter: (value: string | null) => void
  providerFilter: string | null
  setProviderFilter: (value: string | null) => void
  clearAll: () => void
  sortField: AccessServerSortField
  sortDirection: SortDirection
  setSort: (field: string, direction: SortDirection) => void
  page: number
  setPage: (page: number) => void
  pageSize: number
  setPageSize: (size: number) => void
  /** The rows of the current page. */
  rows: InventoryItem[]
  /** How many servers match the search and filters. */
  total: number
}

function sortValue(server: InventoryItem, field: AccessServerSortField): string {
  if (field === 'environment') return server.tags?.[0]?.name ?? ''
  if (field === 'type') return server.type?.[0] ?? ''
  return server.hostname ?? ''
}

function isSortField(value: string): value is AccessServerSortField {
  return value === 'hostname' || value === 'environment' || value === 'type'
}

/** Search, filters, sorting and paging over the loaded servers; the table only renders the result. */
export function useAccessServerList(servers: InventoryItem[]): AccessServerListView {
  const [search, setSearch] = useState('')
  const [environmentFilter, setEnvironmentFilter] = useState<string | null>(null)
  const [typeFilter, setTypeFilter] = useState<string | null>(null)
  const [providerFilter, setProviderFilter] = useState<string | null>(null)
  const [sortField, setSortField] = useState<AccessServerSortField>('hostname')
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0])

  const matching = useMemo(() => {
    const term = search.trim().toLowerCase()
    const filtered = servers.filter((server) => {
      if (term) {
        const haystack = [server.hostname ?? '', ...(server.tags ?? []).map(tag => tag.name), ...(server.domains ?? []), ...(server.ipRanges ?? [])]
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(term)) return false
      }
      if (environmentFilter && !server.tags?.some(tag => tag.id === environmentFilter)) return false
      if (typeFilter && !server.type?.includes(typeFilter)) return false
      if (providerFilter && server.connectivityProviderId !== providerFilter) return false
      return true
    })
    const direction = sortDirection === 'asc' ? 1 : -1
    return filtered.sort((a, b) => sortValue(a, sortField).localeCompare(sortValue(b, sortField)) * direction)
  }, [servers, search, environmentFilter, typeFilter, providerFilter, sortField, sortDirection])

  useEffect(() => {
    setPage(1)
  }, [search, environmentFilter, typeFilter, providerFilter, sortField, sortDirection])

  const lastPage = Math.max(1, Math.ceil(matching.length / pageSize))
  useEffect(() => {
    if (page > lastPage) setPage(lastPage)
  }, [page, lastPage])

  const rows = useMemo(
    () => matching.slice((page - 1) * pageSize, page * pageSize),
    [matching, page, pageSize],
  )

  const clearAll = useCallback(() => {
    setSearch('')
    setEnvironmentFilter(null)
    setTypeFilter(null)
    setProviderFilter(null)
  }, [])

  const setSort = useCallback((field: string, direction: SortDirection) => {
    if (isSortField(field)) setSortField(field)
    setSortDirection(direction)
  }, [])

  return {
    search,
    setSearch,
    environmentFilter,
    setEnvironmentFilter,
    typeFilter,
    setTypeFilter,
    providerFilter,
    setProviderFilter,
    clearAll,
    sortField,
    sortDirection,
    setSort,
    page,
    setPage,
    pageSize,
    setPageSize,
    rows,
    total: matching.length,
  }
}
