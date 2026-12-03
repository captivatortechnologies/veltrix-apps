import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Splunk SOAR — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages the connection between Veltrix and your Splunk SOAR (Security
        Orchestration, Automation and Response) deployment. The connection profile is how the
        platform reaches SOAR — endpoint reachability, TLS verification, request timeout, and
        retries — so pipeline handlers can validate, deploy, health-check, and detect drift on
        the connection.
      </p>
    </AppOverview>
  )
}
