import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Automox — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Automox endpoint patch management configuration as code. Author a configuration in
        the Configuration Canvas and deploy it through the pipeline — validate, deploy, health check,
        drift detection and rollback are handled per configuration type. Changes are applied over the
        Automox Console REST API using a Bearer API key, scoped to an Organization ID.
      </p>
    </AppOverview>
  )
}
