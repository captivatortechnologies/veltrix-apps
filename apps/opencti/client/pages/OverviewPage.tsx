import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * OpenCTI — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages OpenCTI (open-source cyber threat-intelligence platform) configuration as code. Author a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy,
        health check, drift detection and rollback are handled per configuration type. Marking definitions
        are applied over the OpenCTI GraphQL API (HTTPS 443, Bearer token, self-signed tolerated).
      </p>
    </AppOverview>
  )
}
