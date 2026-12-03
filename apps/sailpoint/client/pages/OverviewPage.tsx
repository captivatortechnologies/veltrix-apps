import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * SailPoint — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages SailPoint Identity Security Cloud (ISC) configuration as code through the ISC API.
        Create a configuration in the Configuration Canvas and deploy it through the pipeline —
        validate, deploy, health check, drift detection, and rollback are all handled per
        configuration type. Deploys reconcile live objects against your declared configuration and
        only ever manage what this app created.
      </p>
    </AppOverview>
  )
}
