import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Exabeam - Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages Exabeam New-Scale Security Operations Platform correlation rules as code through the
        Exabeam Correlation Rules API. Create a configuration in the Configuration Canvas and deploy
        it through the pipeline - validate, deploy, health check, drift detection, and rollback are
        all handled per configuration type.
      </p>
      <p>
        This first release is intentionally narrow: research against Exabeam's public API reference
        found a genuine, full create/read/update/delete lifecycle only for Correlation Rules. See the
        Setup Guide and the app README for the full, sourced breakdown of what else was investigated
        and why it is out of scope for now.
      </p>
    </AppOverview>
  )
}
