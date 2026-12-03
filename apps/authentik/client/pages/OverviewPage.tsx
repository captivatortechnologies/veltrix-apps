import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * authentik — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages authentik (open-source Identity Provider) configuration as code. Author a configuration
        in the Configuration Canvas and deploy it through the pipeline — validate, deploy, health check,
        drift detection and rollback are handled per configuration type. Applications are applied over
        the authentik Core REST API, authenticated with a static API token.
      </p>
    </AppOverview>
  )
}
