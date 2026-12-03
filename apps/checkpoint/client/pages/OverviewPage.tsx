import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Check Point — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Check Point Security Management Server configuration as code through the Management
        API (web_api). Create a configuration in the Configuration Canvas and deploy it through the
        pipeline — validate, deploy, health check, drift detection and rollback are all handled per
        configuration type. Every deploy runs inside one Management API session: login, apply the
        declared changes, publish them together (or discard the whole session on any error), then
        logout.
      </p>
    </AppOverview>
  )
}
