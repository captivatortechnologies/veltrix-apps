import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * SonarQube — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages SonarQube quality gates as code. Author a gate — its name, default flag and pass/fail
        conditions (metric / operator / error threshold) — in the Configuration Canvas and deploy it through
        the pipeline: validate, deploy, health check, drift detection and rollback are handled per
        configuration type. Gates are applied over the SonarQube Web API (token authentication, self-signed
        TLS tolerated). BYOL infrastructure hosting for a SonarQube server is planned for a later release.
      </p>
    </AppOverview>
  )
}
