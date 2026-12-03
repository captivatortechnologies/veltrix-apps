import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Palo Alto Panorama — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Palo Alto Networks Panorama configuration as code through the PAN-OS REST API. Author
        a configuration in the Configuration Canvas and deploy it through the pipeline — validate,
        deploy, health check, drift detection and rollback are handled per configuration type. Writes
        land in the Panorama candidate config and are committed to Panorama when auto-commit is on.
      </p>
    </AppOverview>
  )
}
