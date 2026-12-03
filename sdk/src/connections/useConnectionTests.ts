import { useCallback, useState } from 'react'
import { testConnection, type CredentialSummary } from '../client'
import type { TestState } from './types'

/** Per-connection connectivity-test state, keyed by connection id. */
export function useConnectionTests(appId: string): {
  tests: Record<string, TestState>
  runTest: (row: CredentialSummary) => Promise<void>
} {
  const [tests, setTests] = useState<Record<string, TestState>>({})

  const runTest = useCallback(
    async (row: CredentialSummary) => {
      setTests((t) => ({ ...t, [row.id]: { loading: true } }))
      try {
        const result = await testConnection(appId, row.id)
        setTests((t) => ({ ...t, [row.id]: result }))
      } catch (e) {
        setTests((t) => ({ ...t, [row.id]: { ok: false, message: (e as Error).message } }))
      }
    },
    [appId],
  )

  return { tests, runTest }
}
