import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Datadog — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Datadog as code: Security Monitoring rules/suppressions/filters, Sensitive Data Scanner (DLP),
        Log Management (pipelines/archives/metrics/indexes), Monitors, SLOs and RBAC Roles. Create a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy,
        health check, drift detection and rollback are all handled per configuration type. The app
        authenticates with a Datadog API key and Application key against your organization's Datadog site.
      </p>
    </AppOverview>
  )
}
