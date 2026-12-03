import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Cortex XSOAR — Overview. The platform's shared Overview shows setup progress,
 * the pipeline at a glance and the configuration types; this page supplies
 * only the description of what the app manages.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Cortex XSOAR content configuration as code through the XSOAR server REST API.
        Validation, deployment, health checks, drift detection and rollback are handled per
        configuration type. Reconciliation is keyed by name across lists, incident types and
        scheduled jobs.
      </p>
    </AppOverview>
  )
}
