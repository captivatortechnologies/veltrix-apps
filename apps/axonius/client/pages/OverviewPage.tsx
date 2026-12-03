import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Axonius — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Axonius (CAASM — Cyber Asset Attack Surface Management) configuration as code. Author a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy,
        health check, drift detection and rollback are handled per configuration type. Saved queries are
        applied over the Axonius REST API (HTTPS 443, self-signed tolerated) using an API key and secret.
      </p>
    </AppOverview>
  )
}
