import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Netskope — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Netskope configuration as code through the Netskope REST API v2. Create a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate,
        deploy, health check, drift detection, and rollback are all handled per configuration type.
        URL list changes are staged and then applied with a single deploy, and reconcile only ever
        manages what this app created.
      </p>
    </AppOverview>
  )
}
