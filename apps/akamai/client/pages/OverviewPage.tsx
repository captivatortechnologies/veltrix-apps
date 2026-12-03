import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Akamai — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Akamai edge security configuration as code. Author a configuration in the
        Configuration Canvas and deploy it through the pipeline — validate, deploy, health check,
        drift detection and rollback are handled per configuration type. Network Lists are applied
        over the Akamai Network Lists API v2, authenticated with EdgeGrid (EG1-HMAC-SHA256) request
        signing.
      </p>
      <p>
        <strong>Note:</strong> activating a network list (STAGING / PRODUCTION) is a separate step
        in Akamai and is out of scope for this version — the app manages list content only.
      </p>
    </AppOverview>
  )
}
