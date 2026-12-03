import React from 'react'
import {
  AccessServersManager,
  type AccessServerType,
  type AccessServerWebUi,
} from '@veltrixsecops/app-sdk/access-servers'

const SERVER_TYPES: AccessServerType[] = [
  { value: 'search-head', label: 'Search Head (stack)' },
  { value: 'hec-endpoint', label: 'HEC Endpoint' },
  { value: 'ingest-endpoint', label: 'Ingest Endpoint' },
  { value: 'heavy-forwarder', label: 'Heavy Forwarder' },
  { value: 'universal-forwarder', label: 'Universal Forwarder' },
]

const WEB_UI: AccessServerWebUi = {
  label: 'Splunk Web (UI)',
  defaultPort: '8000',
  scheme: 'http',
  note: 'Splunk Web opens over http (its default); if this instance has Web SSL enabled, use https:// instead.',
}

/**
 * Access Servers — the Splunk Cloud stacks, endpoints and forwarders this app
 * deploys to, each with its environment, the Connection used to reach it and
 * the ZTNA provider it is reached through. `appName` must match the manifest
 * name: new servers attach to the platform tool of that name.
 */
export default function AccessServersPage() {
  return (
    <AccessServersManager
      appId="splunk-cloud"
      appName="Splunk Cloud Platform"
      productName="Splunk"
      serverTypes={SERVER_TYPES}
      defaultType="search-head"
      defaultPort="443"
      hostnamePlaceholder="e.g. myorg.splunkcloud.com"
      webUi={WEB_UI}
    />
  )
}
