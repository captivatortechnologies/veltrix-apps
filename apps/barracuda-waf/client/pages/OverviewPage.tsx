import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Barracuda WAF-as-a-Service — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Barracuda WAF-as-a-Service (Web Application Firewall) security configuration as code
        through its native REST API (v4). Create a configuration in the Configuration Canvas and deploy
        it through the pipeline — validate, deploy, health check, drift detection and rollback are all
        handled per configuration type. Each configuration type targets one Application, addressed by
        the registered component's hostname.
      </p>
    </AppOverview>
  )
}
