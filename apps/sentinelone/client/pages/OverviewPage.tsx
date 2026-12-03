import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * SentinelOne — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages SentinelOne endpoint security configuration as code through the SentinelOne
        Management API. Create a configuration in the Configuration Canvas and deploy it through the
        pipeline — validate, deploy, health check, drift detection and rollback are all handled per
        configuration type. Objects are scoped across the Account / Site / Group hierarchy via the
        Scope and Scope ID settings.
      </p>
    </AppOverview>
  )
}
