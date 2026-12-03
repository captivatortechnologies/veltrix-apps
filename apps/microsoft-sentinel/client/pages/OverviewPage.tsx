import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Microsoft Sentinel — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Microsoft Sentinel detection and response content as code through the Azure Resource
        Manager (ARM) API. Create a configuration in the Configuration Canvas and deploy it through the
        pipeline — validate, deploy, health check, drift detection and rollback are all handled per
        configuration type. v1 covers the generally available, genuinely CRUD surface: scheduled
        analytics rules, automation rules and watchlists.
      </p>
    </AppOverview>
  )
}
