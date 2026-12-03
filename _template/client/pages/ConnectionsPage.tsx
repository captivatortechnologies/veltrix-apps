import React from 'react'
import { ConnectionsManager } from '@veltrixsecops/app-sdk/connections'

/**
 * Connections: the endpoint and credential this app uses to reach the tool.
 * `ConnectionsManager` provides the whole page (list, add, edit, test, remove,
 * permission gating); pass only what is specific to your tool.
 *
 * Set `componentType` to one of the manifest's `targets.componentTypes` so
 * saving a connection also registers a deploy target.
 */
export default function ConnectionsPage() {
  return (
    <ConnectionsManager
      appName="My Security Tool"
      appId="my-app"
      componentType="server"
      tokenLabel="API token"
      endpointPlaceholder="e.g. https://tool.example.com:8089"
      endpointHelper="The base URL of the My Security Tool API."
    />
  )
}
