import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * VMware Carbon Black — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages VMware Carbon Black Cloud configuration as code through the CBC API. Create a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate,
        deploy, health check, drift detection, and rollback are all handled per configuration type.
        Reputation overrides have no update API, so a change is applied as delete + recreate, and
        reconcile only ever manages what this app created.
      </p>
    </AppOverview>
  )
}
