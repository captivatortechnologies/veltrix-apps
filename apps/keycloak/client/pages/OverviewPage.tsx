import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Keycloak — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Keycloak (open-source Identity and Access Management) configuration as code. Author a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy,
        health check, drift detection and rollback are handled per configuration type. Clients are applied
        over the Keycloak Admin REST API (HTTPS, self-signed tolerated) using an admin service-account token.
      </p>
    </AppOverview>
  )
}
