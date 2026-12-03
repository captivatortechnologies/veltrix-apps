import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * runZero — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages runZero (asset discovery / attack-surface / network inventory) configuration as code.
        Author a configuration in the Configuration Canvas and deploy it through the pipeline — validate,
        deploy, health check, drift detection and rollback are handled per configuration type. Sites are
        applied over the runZero console REST API (Organization API key, Bearer auth).
      </p>
    </AppOverview>
  )
}
