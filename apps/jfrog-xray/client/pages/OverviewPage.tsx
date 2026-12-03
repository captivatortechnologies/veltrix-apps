import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * JFrog Xray — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages JFrog Xray (software composition analysis / supply-chain security) configuration as
        code through the Xray REST API. Create a configuration in the Configuration Canvas and
        deploy it through the pipeline — validate, deploy, health check, drift detection and rollback
        are all handled per configuration type. The app authenticates with a JFrog Platform Access
        Token (Bearer) against your JFrog Platform host.
      </p>
    </AppOverview>
  )
}
