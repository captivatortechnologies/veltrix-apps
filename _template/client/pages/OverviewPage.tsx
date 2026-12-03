import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Overview. The platform shows the tenant's setup progress, the pipeline at a
 * glance and this app's configuration types; the app supplies its description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages My Security Tool configuration as code. Author a configuration in the Configuration
        Canvas and deploy it through the pipeline: validation, deployment, health check, drift
        detection and rollback are handled per configuration type.
      </p>
    </AppOverview>
  )
}
