import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Cisco ISE — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Cisco Identity Services Engine (ISE) — network access control — configuration as code
        through the ISE External RESTful Services (ERS) API. Create a configuration in the Configuration
        Canvas and deploy it through the pipeline — validate, deploy, health check, drift detection and
        rollback are all handled per configuration type. The app authenticates as an ISE administrator
        (HTTP Basic) against the PAN/admin node's dedicated ERS port (9060).
      </p>
    </AppOverview>
  )
}
