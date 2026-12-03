import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Imperva — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Imperva Cloud WAF (formerly Incapsula) edge security configuration as code. Author a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate,
        deploy, health check, drift detection and rollback are handled per configuration type. ACL
        rules are applied over the Cloud WAF (Incapsula) management API v1, authenticated with an API
        ID and API key.
      </p>
      <p>
        <strong>Note:</strong> this version manages site security / ACL rules (block, alert or
        challenge by client IP, geography or URL). Rules are upserted by name within each site.
      </p>
    </AppOverview>
  )
}
