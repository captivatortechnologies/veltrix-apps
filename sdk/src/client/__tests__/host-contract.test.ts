import { describe, expect, it } from 'vitest'
import * as client from '../index'
import * as hooks from '../../hooks'

// App bundles never ship this SDK's `/hooks` and `/client` code: those imports
// are replaced with reads of `globalThis.__VELTRIX_APP_RUNTIME__.sdk`. Every
// runtime export therefore has to exist on the host too, or it is `undefined`
// at the call site. Adding a name here means adding it to the host's
// `client/src/appRuntime/installHostRuntime.ts` (and its contract test) first.
const HOST_SDK_CONTRACT = [
  'AppContext',
  'HOST_RUNTIME_GLOBAL',
  'addInventoryItem',
  'authFetch',
  'completeOnboarding',
  'createCredential',
  'fetchAppOnboarding',
  'fetchAppOnboardings',
  'getHostRuntime',
  'getOnboardingStatus',
  'listConnectivityProviders',
  'listCredentials',
  'listEnvironments',
  'listInventory',
  'onboardingsOf',
  'removeCredential',
  'removeInventoryItem',
  'requireHostRuntime',
  'resolveTool',
  'revokeOnboarding',
  'runOperation',
  'startOnboarding',
  'testConnection',
  'updateCredential',
  'updateInventoryItem',
  'useAppBranding',
  'useAppContext',
  'useAsync',
  'usePermissions',
  'usePipelineStatus',
]

describe('host runtime contract', () => {
  it('lists every runtime export of the hooks and client entry points', () => {
    const exported = [...new Set([...Object.keys(client), ...Object.keys(hooks)])].sort()
    expect(exported).toEqual(HOST_SDK_CONTRACT)
  })
})
