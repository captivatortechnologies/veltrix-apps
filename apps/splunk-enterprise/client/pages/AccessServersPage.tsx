import React from 'react'
import {
  AccessServersManager,
  type AccessServerInstallHome,
  type AccessServerType,
  type AccessServerWebUi,
  type AccessServersCopy,
} from '@veltrixsecops/app-sdk/access-servers'

const SERVER_TYPES: AccessServerType[] = [
  { value: 'indexer', label: 'Indexer' },
  { value: 'search-head', label: 'Search Head' },
  { value: 'cluster-manager', label: 'Cluster Manager' },
  { value: 'heavy-forwarder', label: 'Heavy Forwarder' },
  { value: 'universal-forwarder', label: 'Universal Forwarder' },
  { value: 'deployment-server', label: 'Deployment Server' },
  { value: 'deployer', label: 'Deployer' },
  { value: 'license-server', label: 'License Server' },
  { value: 'sc4s', label: 'SC4S' },
]

const WEB_UI: AccessServerWebUi = {
  label: 'Splunk Web (UI)',
  defaultPort: '8000',
  scheme: 'http',
  note: 'Splunk Web opens over http (its default); if this instance has Web SSL enabled, use https:// instead.',
}

const SPLUNK_HOME: AccessServerInstallHome = {
  default: '/opt/splunk',
  label: 'Splunk home',
  helperText:
    '$SPLUNK_HOME on this server — /opt/splunk (full Splunk) or /opt/splunkforwarder. Used for staging-dir deploys; auto-detected if left blank.',
}

const COPY: AccessServersCopy = {
  emptyDescription:
    'Add a Splunk server (indexer, search head, cluster manager, forwarder …), assign its environment, then pick the Connection and ZTNA used to reach it.',
  typeHelper: 'A server can serve multiple roles (e.g. indexer + search head).',
}

/**
 * Access Servers — the Splunk servers this app deploys to (indexers, search
 * heads, cluster managers, forwarders …), each with its environment, the
 * Connection used to reach it and the ZTNA provider it is reached through.
 * `appName` must match the manifest name: new servers attach to the platform
 * tool of that name.
 */
export default function AccessServersPage() {
  return (
    <AccessServersManager
      appId="splunk-enterprise"
      appName="Splunk Enterprise"
      productName="Splunk"
      serverTypes={SERVER_TYPES}
      defaultType="indexer"
      defaultPort="8089"
      hostnamePlaceholder="e.g. idx1.splunk.internal"
      webUi={WEB_UI}
      installHome={SPLUNK_HOME}
      copy={COPY}
    />
  )
}
