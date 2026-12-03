import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Akeyless - Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Akeyless configuration as code through the Akeyless REST API. Create a configuration
        in the Configuration Canvas and deploy it through the pipeline - validate, deploy, health
        check, drift detection, and rollback are all handled per configuration type. Static, dynamic
        and rotated secret <em>values</em> are never read, written or diffed by this app - only the
        declarative configuration objects that produce or govern them.
      </p>
    </AppOverview>
  )
}
