import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Vectra AI — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Vectra AI (Network Detection &amp; Response) configuration as code. Author a configuration
        in the Configuration Canvas and deploy it through the pipeline — validate, deploy, health check,
        drift detection and rollback are handled per configuration type. Triage rules are applied over the
        Vectra Detect REST API (v2.5, HTTPS 443).
      </p>
    </AppOverview>
  )
}
