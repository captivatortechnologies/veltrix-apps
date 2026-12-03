import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Cisco Meraki — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Cisco Meraki Dashboard network security configuration as code through the Meraki
        Dashboard API v1. Create a configuration in the Configuration Canvas and deploy it through the
        pipeline — validate, deploy, health check, drift detection and rollback are all handled per
        configuration type. The app authenticates with a Meraki Dashboard API key against the fixed
        api.meraki.com base — there is no per-organization API host to configure.
      </p>
    </AppOverview>
  )
}
