import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Velociraptor — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Velociraptor (open-source endpoint DFIR / hunting platform) configuration as code. Author a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy, health
        check, drift detection and rollback are handled per configuration type. Custom VQL artifacts are applied
        over the Velociraptor gRPC API (mutual TLS) by executing VQL.
      </p>
    </AppOverview>
  )
}
