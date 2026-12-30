import { useCallback, useEffect, useMemo, useState } from 'react'
import type { CredentialSummary } from '../client'
import { fromCredentialType } from './connectionUtils'

export type ConnectionSortDirection = 'asc' | 'desc'

export interface ConnectionListView {
  search: string
  setSearch: (value: string) => void
  environmentFilter: string | null
  setEnvironmentFilter: (value: string | null) => void
  authTypeFilter: string | null
  setAuthTypeFilter: (value: string | null) => void
  attentionOnly: boolean
  setAttentionOnly: (value: boolean) => void
  clearFilters: () => void
  sortField: string
  sortDir: ConnectionSortDirection
  setSort: (field: string, direction: ConnectionSortDirection) => void
  page: number
  setPage: (page: number) => void
  pageSize: number
  setPageSize: (size: number) => void
  /** Rows matching the search and filters, across all pages. */
  totalItems: number
  pageRows: CredentialSummary[]
}

export const needsAttention = (row: CredentialSummary): boolean =>
  !row.hasSecret || !row.tags?.length || !row.endpoint?.trim()

const environmentName = (row: CredentialSummary): string => row.tags?.[0]?.name ?? ''

/** Client-side search, filtering, sorting and paging over the loaded connections. */
export function useConnectionListView(connections: CredentialSummary[]): ConnectionListView {
  const [search, setSearch] = useState('')
  const [environmentFilter, setEnvironmentFilter] = useState<string | null>(null)
  const [authTypeFilter, setAuthTypeFilter] = useState<string | null>(null)
  const [attentionOnly, setAttentionOnly] = useState(false)
  const [sortField, setSortField] = useState('name')
  const [sortDir, setSortDir] = useState<ConnectionSortDirection>('asc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  const filteredSorted = useMemo(() => {
    const term = search.trim().toLowerCase()
    const rows = connections.filter((row) => {
      if (attentionOnly && !needsAttention(row)) return false
      if (term) {
        const haystack = `${row.name ?? ''} ${row.username ?? ''} ${row.endpoint ?? ''} ${row.tags?.map(tag => tag.name).join(' ') ?? ''}`.toLowerCase()
        if (!haystack.includes(term)) return false
      }
      if (environmentFilter && !row.tags?.some(tag => tag.id === environmentFilter)) return false
      if (authTypeFilter && fromCredentialType(row.type) !== authTypeFilter) return false
      return true
    })
    const dir = sortDir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      switch (sortField) {
        case 'environment':
          return environmentName(a).localeCompare(environmentName(b)) * dir
        case 'username':
          return (a.username ?? '').localeCompare(b.username ?? '') * dir
        case 'name':
        default:
          return (a.name ?? '').localeCompare(b.name ?? '') * dir
      }
    })
  }, [connections, search, environmentFilter, authTypeFilter, attentionOnly, sortField, sortDir])

  const lastPage = Math.max(1, Math.ceil(filteredSorted.length / pageSize))
  useEffect(() => { setPage(current => Math.min(current, lastPage)) }, [lastPage])

  const pageRows = useMemo(
    () => filteredSorted.slice((page - 1) * pageSize, page * pageSize),
    [filteredSorted, page, pageSize],
  )

  useEffect(() => {
    setPage(1)
  }, [search, environmentFilter, authTypeFilter, attentionOnly, sortField, sortDir])

  const clearFilters = useCallback(() => {
    setSearch('')
    setEnvironmentFilter(null)
    setAuthTypeFilter(null)
    setAttentionOnly(false)
  }, [])

  const setSort = useCallback((field: string, direction: ConnectionSortDirection) => {
    setSortField(field)
    setSortDir(direction)
  }, [])

  return {
    search,
    setSearch,
    environmentFilter,
    setEnvironmentFilter,
    authTypeFilter,
    setAuthTypeFilter,
    attentionOnly,
    setAttentionOnly,
    clearFilters,
    sortField,
    sortDir,
    setSort,
    page,
    setPage,
    pageSize,
    setPageSize,
    totalItems: filteredSorted.length,
    pageRows,
  }
}
