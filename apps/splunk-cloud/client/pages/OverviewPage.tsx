import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Splunk Cloud Platform — Overview. The platform's shared Overview shows setup
 * progress, the pipeline at a glance and the configuration types; this page
 * supplies only the description of what the app manages.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manage Splunk Cloud Platform configuration as code through the Admin Config Service (ACS)
        API. Validation, deployment, health checks, drift detection and rollback are handled per
        configuration type.
      </p>
      <p>
        One-off stack actions such as a restart or an app export are on the Operations page; they
        are not configuration deployments.
      </p>
    </AppOverview>
  )
}
