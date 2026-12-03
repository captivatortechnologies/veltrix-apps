import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * FortiManager — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Fortinet FortiManager configuration as code through the FortiManager JSON-RPC API.
        Create a configuration in the Configuration Canvas and deploy it through the pipeline —
        validate, deploy, health check, drift detection, and rollback are all handled per
        configuration type. Objects are managed in the ADOM object database; when the ADOM is in
        workspace mode, deploys wrap their changes in a lock / commit / unlock transaction.
      </p>
    </AppOverview>
  )
}
