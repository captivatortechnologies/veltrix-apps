import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Proofpoint Essentials — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Proofpoint Essentials email security configuration as code through the Essentials
        Interface API (v1). Create a configuration in the Configuration Canvas and deploy it through
        the pipeline — validate, deploy, health check, drift detection and rollback are all handled
        per configuration type. Objects are scoped to the organization named in the Organization
        (primary domain) setting.
      </p>
    </AppOverview>
  )
}
