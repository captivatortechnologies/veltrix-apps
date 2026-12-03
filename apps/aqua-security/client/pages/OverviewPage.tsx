import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Aqua Security — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Aqua Security (CNAPP) as code — image, host, function and Kubernetes assurance policies,
        container and host runtime policies, firewall policies, application scopes and Enforcer Group
        protection configuration. Author each in the Configuration Canvas and deploy through the
        pipeline — validate, deploy, health check, drift detection and rollback are handled per
        configuration type. Applied over the Aqua CSP/Enterprise Console REST API with a dedicated Aqua
        user (session-token auth).
      </p>
    </AppOverview>
  )
}
