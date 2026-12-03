import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Ping Identity - Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages PingOne configuration as code through the PingOne Platform API. Create a
        configuration in the Configuration Canvas and deploy it through the pipeline - validate,
        deploy, health check, drift detection, and rollback are all handled per configuration type.
      </p>
    </AppOverview>
  )
}
