import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Semgrep — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Semgrep AppSec Platform configuration as code. Author a configuration in the Configuration
        Canvas and deploy it through the pipeline — validate, deploy, health check, drift detection and
        rollback are handled per configuration type. Project settings are applied over the Semgrep public REST
        API v1 (Bearer token, base URL <code>https://semgrep.dev/api/v1</code>).
      </p>
      <p>
        Note: Semgrep has no API to create a project — projects are created by connecting a repository and
        running a scan. This app updates the settings of projects that already exist.
      </p>
    </AppOverview>
  )
}
