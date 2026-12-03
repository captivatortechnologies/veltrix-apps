import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Wazuh — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Wazuh (open-source SIEM / XDR / HIDS) configuration as code. Author a configuration in the
        Configuration Canvas and deploy it through the pipeline — validate, deploy, health check, drift
        detection and rollback are handled per configuration type. Configuration is applied over the Wazuh
        manager REST API (55000), which is token-authenticated and self-signed by default.
      </p>
    </AppOverview>
  )
}
