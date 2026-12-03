import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// SearchBox
// ---------------------------------------------------------------------------

export type SearchBoxSize = 'sm' | 'md' | 'lg'

export interface SearchBoxProps {
  /** Controlled search text. */
  value: string
  /** Called with the new text — debounced by `debounceMs` when set. */
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  size?: SearchBoxSize
  /** Debounces `onChange` by this many ms; omit (or `0`) to call on every keystroke. */
  debounceMs?: number
  className?: string
  'aria-label'?: string
}

/**
 * SearchBox — delegates to the platform's real SearchBox at render time (leading search icon,
 * a clear button once there's text, optional debounce). The fallback is a bare
 * `<input type="search">` wired straight to `value`/`onChange` — no icon, no debounce, no
 * clear button — but functionally sufficient for typing and clearing.
 *
 * @example
 * <SearchBox value={search} onChange={setSearch} placeholder="Search apps…" debounceMs={250} />
 */
export const SearchBox: React.FC<SearchBoxProps> = (props) => {
  const HostSearchBox = getHostUi<React.FC<SearchBoxProps>>('SearchBox')
  if (HostSearchBox) return <HostSearchBox {...props} />

  const { value, onChange, placeholder, disabled, className, 'aria-label': ariaLabel } = props
  return (
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel ?? placeholder ?? 'Search'}
      className={className}
      style={{ ...fallbackNote, width: '100%', padding: '6px 10px', borderRadius: 6, border: '1px solid #9ca3af' }}
    />
  )
}
SearchBox.displayName = 'SearchBox'
