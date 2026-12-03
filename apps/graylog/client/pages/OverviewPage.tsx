import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Graylog — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Graylog (open-source SIEM / log management) configuration as code. Author a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy,
        health check, drift detection and rollback are handled per configuration type. Streams are applied
        over the Graylog REST API (HTTP Basic auth, X-Requested-By CSRF guard, self-signed TLS tolerated).
      </p>
    </AppOverview>
  )
}
