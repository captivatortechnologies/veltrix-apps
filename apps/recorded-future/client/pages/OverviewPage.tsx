import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Recorded Future — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Recorded Future <strong>Watch Lists</strong> as code. Author a list in the Configuration
        Canvas and deploy it through the pipeline — validate, deploy, health check, drift detection and
        rollback are handled per configuration type. Lists are applied over the Recorded Future List API
        (X-RFToken auth, <code>https://api.recordedfuture.com/list</code>).
      </p>
      <p>
        Recorded Future’s API is overwhelmingly <strong>read</strong> (intelligence lookup / enrichment);
        the List API is its one genuinely writable configuration surface.
      </p>
    </AppOverview>
  )
}
