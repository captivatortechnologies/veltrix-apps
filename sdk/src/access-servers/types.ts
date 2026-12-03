import type { FormDialogSize } from '../ui'

/** One kind of server the app deploys to, e.g. `{ value: 'indexer', label: 'Indexer' }`. */
export interface AccessServerType {
  /** Stored in the server's `type` list and matched against the manifest's component types. */
  value: string
  label: string
}

/** The server's second, browser-facing service. Omit the whole object when the product has none. */
export interface AccessServerWebUi {
  /** Pre-filled for a new server and used when a server has no web port recorded. */
  defaultPort: string
  /** Names the service in the detail view. Defaults to "Web UI". */
  label?: string
  /** Scheme of the "open" link. Defaults to "https". */
  scheme?: 'http' | 'https'
  /** Shown under the service links, e.g. when to use the other scheme. */
  note?: string
}

/**
 * The product's install directory on the server, stored in the platform's
 * `splunkHome` component field. Omit when the app does not deploy to a path.
 */
export interface AccessServerInstallHome {
  /** Pre-filled for a new server and for a server that has none recorded. */
  default: string
  /** Defaults to "Install directory". */
  label?: string
  /** Defaults to `default`. */
  placeholder?: string
  helperText?: string
}

/** Sentences an app may reword. Each falls back to a product-neutral default. */
export interface AccessServersCopy {
  /** Page heading. Defaults to "Access Servers". */
  title?: string
  /** Shown under the page heading. */
  description?: string
  /** Shown when no server has been added yet. */
  emptyDescription?: string
  /** Shown under the add/edit dialog's title. */
  formDescription?: string
  /** Shown under the Type field. */
  typeHelper?: string
}

export interface AccessServersManagerProps {
  /** The app's id, e.g. "splunk-enterprise". Connection tests run against this app. */
  appId: string
  /** The app's manifest `name`; new servers attach to the platform tool of that name. */
  appName: string
  /** Short product noun used in copy ("a Splunk server"). Defaults to `appName`. */
  productName?: string
  /** The server types this app deploys to. Servers of other types are not listed. */
  serverTypes: AccessServerType[]
  /** Pre-selected for a new server. Defaults to the first of `serverTypes`. */
  defaultType?: string
  /** Management/API port pre-filled for a new server and used when one is blank. */
  defaultPort: string
  /** OS login user pre-filled for a new server. Defaults to "root". */
  defaultSshUser?: string
  /** Defaults to "e.g. server1.example.com". */
  hostnamePlaceholder?: string
  webUi?: AccessServerWebUi
  installHome?: AccessServerInstallHome
  /** Defaults to "lg" when `installHome` is set, otherwise "md". */
  formDialogSize?: FormDialogSize
  copy?: AccessServersCopy
  /** How often live ZTNA device status is re-read. Defaults to 30000. */
  devicePollIntervalMs?: number
}

type WithDefaults<T, Optional extends keyof T> = Required<Omit<T, Optional>> & Pick<T, Optional>

export type ResolvedWebUi = WithDefaults<AccessServerWebUi, 'note'>
export type ResolvedInstallHome = WithDefaults<AccessServerInstallHome, 'helperText'>
export type ResolvedCopy = WithDefaults<AccessServersCopy, 'description'>

/** The props above with every default applied; what the internal modules receive. */
export interface AccessServersConfig {
  appId: string
  appName: string
  productName: string
  serverTypes: AccessServerType[]
  defaultType: string
  defaultPort: string
  defaultSshUser: string
  hostnamePlaceholder: string
  webUi: ResolvedWebUi | null
  installHome: ResolvedInstallHome | null
  formDialogSize: FormDialogSize
  copy: ResolvedCopy
}

export interface AccessServerFormState {
  hostname: string
  port: string
  webPort: string
  sshUser: string
  installHome: string
  type: string[]
  environmentId: string
  domains: string
  ipRanges: string
  credentialId: string
  connectivityProviderId: string
}

export type ConnectivityState = 'online' | 'offline' | 'checking'

/** A device on the platform-managed tailnet, as `/api/ztna/devices` returns it. */
export interface ZtnaDeviceSummary {
  id: string
  name: string
  hostname: string
  addresses: string[]
  online: boolean
  lastSeen?: string
  customerTag?: string | null
}
