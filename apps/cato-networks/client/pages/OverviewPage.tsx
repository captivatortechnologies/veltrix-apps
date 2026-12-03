import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Cato Networks - Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Cato Networks (SASE/SSE) configuration as code through the Cato Management
        Application (CMA) GraphQL API. Create a configuration in the Configuration Canvas and deploy
        it through the pipeline - validate, deploy, health check, drift detection, and rollback are
        all handled per configuration type. Internet/WAN Firewall, Application Control and TLS
        Inspection changes are staged in a private draft revision and published as a batch on deploy.
      </p>
    </AppOverview>
  )
}
