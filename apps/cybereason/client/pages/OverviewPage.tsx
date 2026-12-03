import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Cybereason — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Cybereason Defense Platform custom reputations as code. Author a configuration in the
        Configuration Canvas and deploy it through the pipeline — validate, deploy, health check, drift
        detection and rollback are handled per configuration type. Reputations are applied over the
        Cybereason REST API (session-cookie login, POST <code>/rest/classification/update</code>).
      </p>
    </AppOverview>
  )
}
