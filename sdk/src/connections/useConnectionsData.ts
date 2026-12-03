import { useCallback, useEffect, useState } from 'react'
import {
  listCredentials,
  listEnvironments,
  resolveTool,
  type CredentialSummary,
  type EnvironmentRef,
} from '../client'

export interface ConnectionsData {
  connections: CredentialSummary[]
  environments: EnvironmentRef[]
  /** Set only when the list itself could not be loaded. */
  loadError: string | null
  isLoading: boolean
  reload: () => Promise<void>
}

/** The app's connections and the tenant's environments, with a reload. */
export function useConnectionsData(appName: string): ConnectionsData {
  const [connections, setConnections] = useState<CredentialSummary[]>([])
  const [environments, setEnvironments] = useState<EnvironmentRef[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const reload = useCallback(async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const tool = await resolveTool(appName)
      const [creds, envs] = await Promise.all([
        tool ? listCredentials(tool.id) : Promise.resolve([] as CredentialSummary[]),
        listEnvironments(),
      ])
      setConnections(creds)
      setEnvironments(envs)
    } catch (e) {
      setLoadError((e as Error).message)
    } finally {
      setIsLoading(false)
    }
  }, [appName])

  useEffect(() => {
    void reload()
  }, [reload])

  return { connections, environments, loadError, isLoading, reload }
}
