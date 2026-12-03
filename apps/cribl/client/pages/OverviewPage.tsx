import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Cribl — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Cribl Stream (telemetry / observability data pipeline) configuration as code. Author a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy,
        health check, drift detection and rollback are handled per configuration type. Pipelines are applied
        over the Cribl REST API (worker-group aware, self-signed TLS tolerated).
      </p>
    </AppOverview>
  )
}
