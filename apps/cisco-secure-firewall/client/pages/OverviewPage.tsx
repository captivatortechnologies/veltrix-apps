import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Cisco Secure Firewall (FMC) - Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Cisco Secure Firewall Management Center (FMC) configuration as code through the FMC
        REST API - access control policies &amp; rules, network/port/URL objects &amp; groups, and
        security zones. Create a configuration in the Configuration Canvas and deploy it through the
        pipeline - validate, deploy, health check, drift detection, and rollback are all handled per
        configuration type. Deploying to managed firewalls is a separate, opt-in activation step (see
        the Setup Guide) - not something authored here.
      </p>
    </AppOverview>
  )
}
