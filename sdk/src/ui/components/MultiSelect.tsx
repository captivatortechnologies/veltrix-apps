import * as React from 'react'
import { getHostUi, fallbackNote } from '../host'

// ---------------------------------------------------------------------------
// MultiSelect
// ---------------------------------------------------------------------------

export type MultiSelectSize = 'sm' | 'md' | 'lg'

export interface MultiSelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface MultiSelectProps {
  options: MultiSelectOption[]
  /** Currently selected values. */
  value?: string[]
  /** Called with the new list of selected values. */
  onChange?: (values: string[]) => void
  placeholder?: string
  label?: string
  error?: string
  helperText?: string
  size?: MultiSelectSize
  disabled?: boolean
  fullWidth?: boolean
  /** Show a filter box inside the dropdown. Defaults to true. */
  searchable?: boolean
  /** How many chips to show in the trigger before "+N more". Defaults to 3. */
  maxTagCount?: number
  className?: string
  name?: string
  'aria-label'?: string
}

/**
 * MultiSelect — delegates to the platform's real searchable multi-selection
 * dropdown at render time (selected values as removable chips, a filter box,
 * select-all / clear). The fallback is a native `<select multiple>` for local
 * dev / tests. Use for any multi-value picker (environments, tags, targets…).
 *
 * @example
 * <MultiSelect label="Environments" value={ids} onChange={setIds}
 *   options={envs.map(e => ({ value: e.id, label: e.name }))} />
 */
export const MultiSelect: React.FC<MultiSelectProps> = (props) => {
  const HostMultiSelect = getHostUi<React.FC<MultiSelectProps>>('MultiSelect')
  if (HostMultiSelect) return <HostMultiSelect {...props} />

  const { options, value = [], onChange, label, disabled, fullWidth = true, name } = props
  return (
    <label style={{ ...fallbackNote, display: 'block', width: fullWidth ? '100%' : undefined }}>
      {label && <span style={{ display: 'block', marginBottom: 4, fontSize: 14, fontWeight: 500 }}>{label}</span>}
      <select
        multiple
        name={name}
        disabled={disabled}
        value={value}
        aria-label={props['aria-label']}
        onChange={(e) => onChange?.(Array.from(e.target.selectedOptions, (o) => o.value))}
        style={{ width: '100%', minHeight: 96, padding: '6px 10px', borderRadius: 6, border: '1px solid #9ca3af' }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
MultiSelect.displayName = 'MultiSelect'
