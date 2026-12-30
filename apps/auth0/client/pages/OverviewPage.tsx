import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Auth0 — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Auth0 (Okta-owned enterprise identity platform) configuration as code. Author a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy,
        health check, drift detection and rollback are handled per configuration type. User Management includes profiles, access, roles, permissions and organization membership. Changes are applied over the Auth0 Management API v2, authenticated with a Machine-to-Machine
        client-credentials access token.
      </p>
    </AppOverview>
  )
}
