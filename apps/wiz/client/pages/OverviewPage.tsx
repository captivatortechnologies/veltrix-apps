import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Wiz — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Wiz (CNAPP) cloud security configuration as code through the Wiz GraphQL API. Create a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy,
        health check, drift detection and rollback are all handled per configuration type. The app
        authenticates as a Wiz service account (OAuth2 client credentials) against your tenant's regional
        API endpoint.
      </p>
    </AppOverview>
  )
}
