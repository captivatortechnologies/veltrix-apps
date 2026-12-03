import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// FilterBar
// ---------------------------------------------------------------------------

export interface FilterOption {
  value: string
  label: string
}

export interface FilterDefinition {
  /** Stable identifier; also the React key for this filter's dropdown. */
  key: string
  /** Shown as the dropdown's placeholder/aria-label, and as its entry in the "Add filter" menu. */
  label: string
  options: FilterOption[]
  /** `null` (not `''`) represents "no selection" — the value FilterBar clears back to. */
  value: string | null
  onChange: (value: string | null) => void
  /** Always rendered when true. Omit/false to make this filter addable/removable via the "Add filter" menu. */
  alwaysVisible?: boolean
}

export interface FilterBarSearchProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

export interface FilterBarProps {
  filters: FilterDefinition[]
  /** Renders a SearchBox ahead of the filter dropdowns when provided. */
  search?: FilterBarSearchProps
  /**
   * Called by "Clear all" instead of FilterBar's own clearing logic. Omit it to let FilterBar
   * clear every filter with a value itself (`filter.onChange(null)` for each).
   */
  onClearAll?: () => void
  addFilterLabel?: string
  className?: string
}

/**
 * FilterBar — delegates to the platform's real FilterBar at render time: an optional
 * SearchBox, always-visible filter dropdowns, and optional filters the user can add/remove via
 * an "Add filter" menu (a filter with a non-null `value` is always treated as visible, even
 * before the user explicitly adds it). The fallback renders every filter as a plain,
 * always-visible native `<select>` — no add/remove menu, no styled search box — so an app page
 * under test still exposes every filter's full behavior via `onChange`.
 *
 * @example
 * <FilterBar
 *   search={{ value: search, onChange: setSearch, placeholder: 'Search apps…' }}
 *   filters={[
 *     { key: 'vendor', label: 'Vendor', options: vendorOptions, value: vendor, onChange: setVendor, alwaysVisible: true },
 *     { key: 'category', label: 'Category', options: categoryOptions, value: category, onChange: setCategory },
 *   ]}
 * />
 */
export const FilterBar: React.FC<FilterBarProps> = (props) => {
  const HostFilterBar = getHostUi<React.FC<FilterBarProps>>('FilterBar')
  if (HostFilterBar) return <HostFilterBar {...props} />

  const { filters, search, className } = props
  return (
    <div className={className} style={{ ...fallbackNote, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
      {search && (
        <input
          type="search"
          aria-label={search.placeholder ?? 'Search'}
          placeholder={search.placeholder}
          value={search.value}
          onChange={(event) => search.onChange(event.target.value)}
          style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #9ca3af' }}
        />
      )}
      {filters.map((filter) => (
        <label key={filter.key} style={{ display: 'flex', flexDirection: 'column', fontSize: 12 }}>
          {filter.label}
          <select
            aria-label={filter.label}
            value={filter.value ?? ''}
            onChange={(event) => filter.onChange(event.target.value === '' ? null : event.target.value)}
            style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #9ca3af' }}
          >
            <option value="">{filter.label}</option>
            {filter.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  )
}
FilterBar.displayName = 'FilterBar'
