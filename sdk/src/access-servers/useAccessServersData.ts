import { useCallback, useMemo } from 'react'
import {
  listConnectivityProviders,
  listCredentials,
  listEnvironments,
  listInventory,
  resolveTool,
  type ConnectivityProviderRef,
  type CredentialSummary,
  type EnvironmentRef,
  type InventoryItem,
} from '../client'
import { useAsync } from '../hooks/use-async'
import { isAppServer } from './serverUtils'
import type { AccessServerType } from './types'

export interface AccessServerLookups {
  connections: CredentialSummary[]
  providers: ConnectivityProviderRef[]
  environments: EnvironmentRef[]
}

export interface AccessServersData extends AccessServerLookups {
  servers: InventoryItem[]
  isLoading: boolean
  /** False until the servers and their lookups have each loaded once. */
  hasLoaded: boolean
  /** The latest load's failure. Rows already on screen are kept. */
  loadError: string | null
  reload: () => Promise<void>
  /** Re-reads connections, providers and environments without a loading state. */
  refreshLookups: () => Promise<void>
}

const NO_LOOKUPS: AccessServerLookups = { connections: [], providers: [], environments: [] }

async function loadLookups(appName: string): Promise<AccessServerLookups> {
  const tool = await resolveTool(appName)
  const [connections, providers, environments] = await Promise.all([
    tool ? listCredentials(tool.id) : Promise.resolve<CredentialSummary[]>([]),
    listConnectivityProviders(),
    listEnvironments(),
  ])
  return { connections, providers, environments }
}

/** The app's access servers plus the connections, ZTNA providers and environments they refer to. */
export function useAccessServersData(appName: string, serverTypes: AccessServerType[]): AccessServersData {
  const inventory = useAsync(listInventory, [])
  const lookups = useAsync(() => loadLookups(appName), [appName])

  const typeValues = useMemo(() => new Set(serverTypes.map((type) => type.value)), [serverTypes])
  const servers = useMemo(
    () => (inventory.data ?? []).filter((item) => isAppServer(item, typeValues)),
    [inventory.data, typeValues],
  )

  const reloadInventory = inventory.reload
  const refreshLookups = lookups.reload
  const reload = useCallback(async () => {
    await Promise.all([reloadInventory(), refreshLookups()])
  }, [reloadInventory, refreshLookups])

  const lookupsLoaded = lookups.data !== null
  const failure = inventory.error ?? (lookupsLoaded ? null : lookups.error)

  return {
    ...(lookups.data ?? NO_LOOKUPS),
    servers,
    isLoading: inventory.isLoading || (lookups.isLoading && !lookupsLoaded),
    hasLoaded: inventory.data !== null && lookupsLoaded,
    loadError: failure ? failure.message : null,
    reload,
    refreshLookups,
  }
}
