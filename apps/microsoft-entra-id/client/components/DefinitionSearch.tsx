import React, { useState } from 'react'
import { FORM_STACK } from './layout'
import { Button, SearchBox } from '@veltrixsecops/app-sdk/ui'

export function DefinitionFields({ busy, children }: React.PropsWithChildren<{ busy: boolean }>) {
  return (
    <fieldset disabled={busy} style={{ ...FORM_STACK, padding: 0, margin: 0, border: 0, minWidth: 0 }}>
      {children}
    </fieldset>
  )
}

type Definition = { id: string; name: string; permission: string; description?: string }

export function DefinitionSearch({ definitions, label, disabled, onChoose }: {
  definitions: readonly Definition[]
  label: string
  disabled: boolean
  onChoose: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const matches = definitions.filter(item =>
    [item.name, item.description, item.permission].join(' ').toLowerCase().includes(term),
  )
  return (
    <div style={{ ...FORM_STACK, gap: 10, marginBottom: 18, maxHeight: 280, overflowY: 'auto', padding: 3 }}>
      <SearchBox value={query} onChange={setQuery} disabled={disabled}
        aria-label={`Find ${label}`} placeholder={`Find ${label} or permissions`} />
      {term && (
        <>
          <p role="status">{matches.length ? `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}` : 'No matches. Try another name or permission.'}</p>
          {matches.map(item => (
            <div key={item.id}>
              <Button variant="secondary" size="sm" disabled={disabled} onClick={() => {
                onChoose(item.id)
                setQuery('')
              }}>{item.name}</Button>{'  '}
              <small>{item.permission}</small>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
