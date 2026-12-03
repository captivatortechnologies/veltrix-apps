import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * ServiceNow — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages ServiceNow configuration as code over the Table API (HTTPS, HTTP Basic auth). Author a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy,
        health check, drift detection and rollback are handled per configuration type.
      </p>
      <p>
        v0.1.0 manages <strong>business rules</strong> (the <code>sys_script</code> table): server-side
        scripts that run before/after/async or on query for a given table. ServiceNow is a large platform;
        this is a focused, security-relevant starting surface with more configuration types to follow.
      </p>
    </AppOverview>
  )
}
