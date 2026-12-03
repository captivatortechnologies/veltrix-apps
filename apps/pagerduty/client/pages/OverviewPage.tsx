import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * PagerDuty — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages PagerDuty incident-response configuration as code through the PagerDuty REST API v2.
        Create a configuration in the Configuration Canvas and deploy it through the pipeline —
        validate, deploy, health check, drift detection and rollback are all handled per configuration
        type. Auth is a REST API key; the base URL is fixed at <code>https://api.pagerduty.com</code>.
      </p>
    </AppOverview>
  )
}
