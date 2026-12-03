import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Google SecOps — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Google Security Operations (Chronicle) configuration as code through the SecOps
        REST API. Create a configuration in the Configuration Canvas and deploy it through the
        pipeline — validate, deploy, health check, drift detection, and rollback are all handled per
        configuration type. Reference lists cannot be deleted, so reconcile empties the ones this
        app created and no longer declares.
      </p>
    </AppOverview>
  )
}
