import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Greenbone — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Greenbone / OpenVAS vulnerability scanning configuration as code. Author a configuration in
        the Configuration Canvas and deploy it through the pipeline — validate, deploy, health check, drift
        detection and rollback are handled per configuration type. Scan targets are applied over the Greenbone
        Management Protocol (GMP) — XML over a TLS socket (default port 9390), not REST.
      </p>
    </AppOverview>
  )
}
