import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * GitHub Advanced Security — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages GitHub Advanced Security posture as code. Author a per-repository configuration in the
        Configuration Canvas and deploy it through the pipeline — validate, deploy, health check, drift
        detection and rollback are handled per configuration type. Features (GitHub Advanced Security,
        secret scanning, push protection, Dependabot security updates and CodeQL default setup) are applied
        over the GitHub REST API.
      </p>
    </AppOverview>
  )
}
