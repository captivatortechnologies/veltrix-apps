import { useContext } from 'react'
import { AppContext } from '../hooks'
import type { AppPermissionsApi } from '../client'

export interface ConnectionPermissions {
  /** Add, edit and remove connections — the platform's `credential:write`. */
  canWrite: boolean
  /** Run a connectivity test — the platform's `apps:write`. */
  canTest: boolean
  /** Start a "Connect …" onboarding flow — the platform's `apps:write`. */
  canOnboard: boolean
}

const PLATFORM_SCOPE = { appId: null }

/**
 * Whether the signed-in user holds a platform permission. Anything short of a
 * definite "no" counts as permitted, because the server enforces every one of
 * these: no permission API (an older host, or outside the platform), an API
 * that throws, or one that has resolved no grants at all for this user.
 */
function isGranted(api: AppPermissionsApi | undefined, resource: string, action: string): boolean {
  if (typeof api?.has !== 'function') return true
  try {
    if (api.has(resource, action, PLATFORM_SCOPE)) return true
    return typeof api.list === 'function' && api.list().length === 0
  } catch {
    return true
  }
}

/**
 * The write controls this page may offer, mirroring the permissions the
 * platform's routes enforce (all platform-scoped, hence `appId: null`):
 * `credential:write` on POST/PUT/DELETE `/api/credentials`, and `apps:write`
 * on the connectivity-test and onboarding routes under `/api/apps/:appId`.
 */
export function useConnectionPermissions(): ConnectionPermissions {
  const api = useContext(AppContext)?.permissions as AppPermissionsApi | undefined
  const canUseApp = isGranted(api, 'apps', 'write')
  return {
    canWrite: isGranted(api, 'credential', 'write'),
    canTest: canUseApp,
    canOnboard: canUseApp,
  }
}
