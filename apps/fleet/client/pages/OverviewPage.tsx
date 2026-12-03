import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Fleet — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Fleet (open-source osquery fleet management) configuration as code. Author a configuration
        in the Configuration Canvas and deploy it through the pipeline — validate, deploy, health check,
        drift detection and rollback are handled per configuration type. Saved osquery queries are applied
        over the Fleet REST API (/api/v1/fleet).
      </p>
    </AppOverview>
  )
}
