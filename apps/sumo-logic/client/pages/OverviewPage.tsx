import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Sumo Logic — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Sumo Logic (cloud SIEM &amp; log analytics) configuration as code. Author a configuration in
        the Configuration Canvas and deploy it through the pipeline — validate, deploy, health check, drift
        detection and rollback are handled per configuration type. Field Extraction Rules are applied over the
        Sumo Logic Management API (HTTPS) using an Access ID / Access Key.
      </p>
    </AppOverview>
  )
}
