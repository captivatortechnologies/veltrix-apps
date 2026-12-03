import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Microsoft Defender for Endpoint — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Microsoft Defender for Endpoint threat intelligence and operational content as
        code — file, network and certificate indicators, custom detection rules (preview), device
        tags and business criticality, the Live Response script library, and Defender
        Vulnerability Management authenticated (SNMP) network scan definitions. Create a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate,
        deploy, health check, drift detection and rollback are all handled per configuration type.
      </p>
    </AppOverview>
  )
}
