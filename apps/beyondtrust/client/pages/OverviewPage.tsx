import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * BeyondTrust — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages BeyondTrust Password Safe (privileged access management) configuration as code. Author a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy,
        health check, drift detection and rollback are handled per configuration type. Functional accounts
        are applied over the BeyondInsight REST API inside a PS-Auth session (HTTPS, self-signed tolerated).
      </p>
    </AppOverview>
  )
}
