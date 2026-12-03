import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Microsoft Intune — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Microsoft Intune endpoint-security policies as code through the Microsoft Graph API.
        Create a configuration in the Configuration Canvas and deploy it through the pipeline —
        validate, deploy, health check, drift detection and rollback are all handled per
        configuration type. These policies configure Microsoft Defender for Endpoint and can be
        delivered via Intune or Defender security settings management.
      </p>
    </AppOverview>
  )
}
