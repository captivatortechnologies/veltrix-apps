import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Rubrik — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Rubrik (backup, ransomware recovery and data security) configuration as code through
        the Rubrik CDM v2 REST API. Author an SLA Domain in the Configuration Canvas and deploy it
        through the pipeline — validate, deploy, health check, drift detection and rollback are handled
        per configuration type. Changes are applied over HTTPS with a service-account session
        (self-signed certificates tolerated).
      </p>
    </AppOverview>
  )
}
