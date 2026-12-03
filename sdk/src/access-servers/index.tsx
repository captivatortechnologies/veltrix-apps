// =============================================================================
// @veltrixsecops/app-sdk/access-servers — the reusable Access Servers page.
//
// The list of servers an app deploys to (add, edit, remove, search, filter),
// with live ZTNA connectivity and a per-server detail view. An app mounts
// <AccessServersManager /> with its own server types, ports and wording; the
// servers themselves stay platform-owned deployment targets.
// =============================================================================

export { AccessServersManager, default } from './AccessServersManager'
export type {
  AccessServersManagerProps,
  AccessServerType,
  AccessServerWebUi,
  AccessServerInstallHome,
  AccessServersCopy,
  ConnectivityState,
  ZtnaDeviceSummary,
} from './types'

export { ConnectivityDot } from './ConnectivityDot'
export type { ConnectivityDotProps } from './ConnectivityDot'

export { useZtnaDevices } from './useZtnaDevices'
export type { ZtnaDevicesState } from './useZtnaDevices'
export { MANAGED_PROVIDER_TYPE, matchDevice } from './ztnaDevices'
