import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Mimecast — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Mimecast configuration as code through the Mimecast API. Create a configuration in
        the Configuration Canvas and deploy it through the pipeline — validate, deploy, health
        check, drift detection, and rollback are all handled per configuration type. Managed URLs
        have no update API, so a change is applied as delete + recreate, and reconcile only ever
        manages what this app created.
      </p>
    </AppOverview>
  )
}
