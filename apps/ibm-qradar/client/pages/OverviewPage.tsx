import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * IBM QRadar — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages IBM QRadar configuration as code through the QRadar REST API. Create a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate,
        deploy, health check, drift detection, and rollback are all handled per configuration type.
        Reference sets are reconciled to exactly the declared values, and reconcile only ever
        manages what this app created.
      </p>
    </AppOverview>
  )
}
