import { useAsync } from '@veltrixsecops/app-sdk/hooks'
import { listCredentials, resolveTool } from '@veltrixsecops/app-sdk/client'

export interface EntraConnection {
  id: string
  name: string
}

export interface EntraConnections {
  connections: EntraConnection[]
  error: string | null
  isLoading: boolean
}

const NONE: EntraConnection[] = []

async function loadConnections(): Promise<EntraConnection[]> {
  const tool = await resolveTool('Microsoft Entra ID')
  const credentials = tool ? await listCredentials(tool.id) : []
  return credentials.map(({ id, name }) => ({ id, name }))
}

export function useEntraConnections(): EntraConnections {
  const { data, error, isLoading } = useAsync(loadConnections)
  return { connections: data ?? NONE, error: error?.message ?? null, isLoading }
}
