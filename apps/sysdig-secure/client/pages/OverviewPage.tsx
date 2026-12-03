import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Sysdig Secure — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Sysdig Secure custom Falco (threat-detection) rules as code. Author rules in the
        Configuration Canvas and deploy them through the pipeline — validate, deploy, health check,
        drift detection and rollback are handled per configuration type. Rules are applied over the
        Sysdig Secure REST API (<code>/api/secure/rules</code>) with a Bearer API token.
      </p>
    </AppOverview>
  )
}
