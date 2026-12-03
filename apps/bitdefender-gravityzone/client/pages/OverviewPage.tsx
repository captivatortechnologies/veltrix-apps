import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Bitdefender GravityZone — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Bitdefender GravityZone endpoint security configuration as code through the GravityZone
        Control Center Public API — a JSON-RPC 2.0 API (not REST), authenticated with a single API key over
        HTTP Basic. Create a configuration in the Configuration Canvas and deploy it through the pipeline —
        validate, deploy, health check, drift detection and rollback are all handled per configuration type.
        GravityZone's Policies service is overwhelmingly list/read-only — full policy authoring happens only
        in the Control Center console; see the Setup Guide for what this app can and cannot manage.
      </p>
    </AppOverview>
  )
}
