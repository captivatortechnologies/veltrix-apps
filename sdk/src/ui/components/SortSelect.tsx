import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// SortSelect
// ---------------------------------------------------------------------------

export type SortDirection = 'asc' | 'desc'

export interface SortOption {
  value: string
  label: string
}

export interface SortSelectProps {
  /** Sortable fields, e.g. `[{ value: 'name', label: 'Name' }, { value: 'updatedAt', label: 'Updated' }]`. */
  options: SortOption[]
  /** Selected field key. */
  value: string
  direction: SortDirection
  /** Called with the field and direction together, whichever one the interaction changed. */
  onChange: (value: string, direction: SortDirection) => void
  disabled?: boolean
  className?: string
}

/**
 * SortSelect — delegates to the platform's real SortSelect at render time: a labeled field
 * Select paired with an asc/desc direction toggle button, styled to sit in the same toolbar
 * row as FilterBar. The standalone sort control for list/card surfaces that aren't a
 * DataTable (which has its own column-header sort). The fallback is a native `<select>` for
 * the field plus a button that flips direction.
 *
 * @example
 * <SortSelect
 *   options={[{ value: 'name', label: 'Name' }, { value: 'updatedAt', label: 'Last updated' }]}
 *   value={sortField}
 *   direction={sortDirection}
 *   onChange={(field, direction) => { setSortField(field); setSortDirection(direction) }}
 * />
 */
export const SortSelect: React.FC<SortSelectProps> = (props) => {
  const HostSortSelect = getHostUi<React.FC<SortSelectProps>>('SortSelect')
  if (HostSortSelect) return <HostSortSelect {...props} />

  const { options, value, direction, onChange, disabled, className } = props
  const directionLabel = direction === 'asc' ? 'Sort ascending' : 'Sort descending'

  return (
    <div className={className} style={{ ...fallbackNote, display: 'flex', alignItems: 'center', gap: 6 }}>
      <select
        aria-label="Sort by"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value, direction)}
        style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #9ca3af' }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(value, direction === 'asc' ? 'desc' : 'asc')}
        aria-label={directionLabel}
        style={{ padding: '4px 10px' }}
      >
        {direction === 'asc' ? '↑' : '↓'}
      </button>
    </div>
  )
}
SortSelect.displayName = 'SortSelect'
