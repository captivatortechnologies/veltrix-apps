import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

export interface PaginationProps {
  /** 1-based current page. */
  page: number
  pageSize: number
  totalItems: number
  onPageChange: (page: number) => void
  /** Renders a page-size selector when provided together with `pageSizeOptions`. */
  onPageSizeChange?: (size: number) => void
  pageSizeOptions?: number[]
  disabled?: boolean
  className?: string
}

/**
 * Pagination — delegates to the platform's real Pagination at render time: a "Showing X–Y of
 * N" summary, numbered pages with ellipsis for large ranges, an optional page-size Select, and
 * `aria-current="page"` on the active page — visually consistent with DataTable's built-in
 * pagination footer. The fallback is a plain Prev/Next pair with "page X of Y" text.
 *
 * @example
 * <Pagination page={page} pageSize={20} totalItems={total} onPageChange={setPage} />
 */
export const Pagination: React.FC<PaginationProps> = (props) => {
  const HostPagination = getHostUi<React.FC<PaginationProps>>('Pagination')
  if (HostPagination) return <HostPagination {...props} />

  const { page, pageSize, totalItems, onPageChange, disabled, className } = props
  const pageCount = Math.max(1, Math.ceil(totalItems / pageSize))
  const canGoPrev = !disabled && page > 1
  const canGoNext = !disabled && page < pageCount

  return (
    <nav aria-label="Pagination" className={className} style={{ ...fallbackNote, display: 'flex', alignItems: 'center', gap: 12 }}>
      <button type="button" onClick={() => onPageChange(page - 1)} disabled={!canGoPrev} style={{ padding: '4px 10px' }}>
        Prev
      </button>
      <span>
        page {page} of {pageCount}
      </span>
      <button type="button" onClick={() => onPageChange(page + 1)} disabled={!canGoNext} style={{ padding: '4px 10px' }}>
        Next
      </button>
    </nav>
  )
}
Pagination.displayName = 'Pagination'
