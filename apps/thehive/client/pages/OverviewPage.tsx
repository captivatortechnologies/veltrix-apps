import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * TheHive — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages TheHive (open-source Security Incident Response Platform / SOAR) configuration as
        code. Author a configuration in the Configuration Canvas and deploy it through the pipeline —
        validate, deploy, health check, drift detection and rollback are handled per configuration
        type. Case templates are applied over the TheHive REST API (Bearer API key, self-signed
        tolerated). Primary target is TheHive 5 (/api/v1); TheHive 4 (/api/case/template) is a
        flagged alternate.
      </p>
    </AppOverview>
  )
}
