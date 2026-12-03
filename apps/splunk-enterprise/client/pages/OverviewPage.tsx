import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Splunk Enterprise — Overview. The platform's shared Overview shows setup
 * progress, the pipeline at a glance and the configuration types; this page
 * supplies only the description of what the app manages.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manage Splunk Enterprise configuration as code through the Splunk management API (REST, port
        8089). Validation, deployment, health checks, drift detection and rollback are handled per
        configuration type.
      </p>
      <p>
        Beyond configurations, this app also provisions and tracks BYOL infrastructure through
        configured platform workers, plans upgrades and keeps version records (Infrastructure and
        Upgrades), and records license XML with live licensing status (License). Recording a license
        file does not install it on Splunk.
      </p>
    </AppOverview>
  )
}
