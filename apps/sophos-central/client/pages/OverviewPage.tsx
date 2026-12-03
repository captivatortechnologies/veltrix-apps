import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Sophos Central — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Sophos Central endpoint configuration as code through the Sophos Central public APIs. Create a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy, health
        check, drift detection and rollback are all handled per configuration type. The app authenticates with an
        OAuth2 client-credentials service principal and resolves your tenant's data-region API host automatically
        via the Who-Am-I API — there is no data region to configure by hand.
      </p>
    </AppOverview>
  )
}
