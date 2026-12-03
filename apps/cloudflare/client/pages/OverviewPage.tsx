import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Cloudflare — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Cloudflare configuration as code through the Cloudflare API. Create a configuration
        in the Configuration Canvas and deploy it through the pipeline — validate, deploy, health
        check, drift detection and rollback are all handled per configuration type. The component
        hostname is the zone domain; zone and account ids are resolved automatically.
      </p>
    </AppOverview>
  )
}
