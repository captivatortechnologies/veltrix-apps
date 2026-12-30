import React from 'react'
import { AppLink, AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * Akamai — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manage network and client lists, Edge DNS, Cloudlets and EdgeWorkers. Deploy changes
        through the pipeline and review each configuration’s history.
      </p>
      <p>
        Updating a network list and activating it are separate steps. Use{' '}
        <AppLink page="/config/network-list-activation">Network List Activation</AppLink>{' '}
        to choose staging or production.
      </p>
    </AppOverview>
  )
}
