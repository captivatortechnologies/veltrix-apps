import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Delinea Secret Server — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Delinea Secret Server (Privileged Access Management) configuration as code through the
        Secret Server REST API. Author a configuration in the Configuration Canvas and deploy it through
        the pipeline — validate, deploy, health check, drift detection and rollback are handled per
        configuration type. Applied over HTTPS with an OAuth2 password-grant bearer token
        (self-signed tolerated).
      </p>
    </AppOverview>
  )
}
