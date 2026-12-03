import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * JumpCloud — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages JumpCloud directory configuration as code. Author a configuration in the
        Configuration Canvas and deploy it through the pipeline — validate, deploy, health check,
        drift detection and rollback are handled per configuration type. Changes are applied over the
        JumpCloud REST API (v2) using an <code>x-api-key</code> header.
      </p>
    </AppOverview>
  )
}
