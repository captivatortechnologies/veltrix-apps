import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * OPNsense — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages OPNsense open-source firewall configuration as code through its REST API. Create a
        configuration in the Configuration Canvas and deploy it through the pipeline — validate, deploy,
        health check, drift detection and rollback are all handled per configuration type. Every deploy
        stages every add/update/remove first, then applies them all together with one apply/reconfigure
        call — nothing reaches the running firewall until that step runs. Firewall Rules and Source NAT
        require OPNsense 24.1 or later; see Setup Guide for details.
      </p>
    </AppOverview>
  )
}
