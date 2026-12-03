import React from 'react'
import { Badge } from '../ui'
import { visuallyHidden } from './connectionUtils'
import type { TestState } from './types'

interface ConnectionTestResultProps {
  /** Named in the announcement, so a result read out of context says which row it is for. */
  connectionName: string
  state: TestState | undefined
}

const wrapAnywhere: React.CSSProperties = { overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }

/**
 * The outcome of a row's connectivity test, shown in full. The live region is
 * always mounted — empty until there is a result — so assistive technology
 * announces the result when it arrives.
 */
export function ConnectionTestResult({ connectionName, state }: ConnectionTestResultProps) {
  const result = state && !('loading' in state) ? state : null
  const details = result?.details?.filter(Boolean) ?? []

  return (
    <div role="status" style={{ maxWidth: 420, textAlign: 'left' }}>
      {result ? (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, fontSize: 12 }}>
          <span style={visuallyHidden}>Test result for {connectionName}: </span>
          <Badge variant={result.ok ? 'success' : 'danger'} size="sm">
            <span aria-hidden="true">{result.ok ? '✓ ' : '✗ '}</span>
            {result.ok ? 'Passed' : 'Failed'}
          </Badge>
          <div style={{ minWidth: 0, color: result.ok ? 'var(--color-success, #16a34a)' : 'var(--color-danger, #dc2626)' }}>
            <span style={wrapAnywhere}>
              {result.message}
              {result.latencyMs != null ? ` · ${result.latencyMs} ms` : ''}
            </span>
            {details.length > 0 ? (
              <details style={{ marginTop: 4 }}>
                <summary style={{ cursor: 'pointer' }}>
                  Details<span style={visuallyHidden}> of the test of {connectionName}</span>
                </summary>
                <ul style={{ margin: '4px 0 0', paddingLeft: 16 }}>
                  {details.map((line, index) => (
                    <li key={index} style={wrapAnywhere}>
                      {line}
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
