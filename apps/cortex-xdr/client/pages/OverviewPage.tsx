import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Cortex XDR — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Palo Alto Networks Cortex XDR configuration as code. Author a configuration in the
        Configuration Canvas and deploy it through the pipeline — validate, deploy, health check, drift
        detection and rollback are handled per configuration type. Threat indicators (IOCs) are applied over
        the Cortex XDR public REST API (Standard auth: x-xdr-auth-id + Authorization).
      </p>
    </AppOverview>
  )
}
