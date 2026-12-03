import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Trend Micro Vision One — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Trend Micro Vision One threat intelligence as code. Author a configuration in the
        Configuration Canvas and deploy it through the pipeline — validate, deploy, health check, drift
        detection and rollback are handled per configuration type. Suspicious objects are applied over the
        Trend Vision One public REST API (v3.0, Bearer token) at your regional API host.
      </p>
    </AppOverview>
  )
}
