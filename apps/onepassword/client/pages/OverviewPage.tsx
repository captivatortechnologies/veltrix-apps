import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * 1Password - Overview. The platform's shared Overview shows setup progress,
 * the pipeline at a glance and the configuration types; this page supplies
 * only the description of what the app manages.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages 1Password Business/Team identity and access configuration as code through the
        self-hosted SCIM Bridge - user provisioning and Group membership, the mechanism 1Password uses
        to grant and revoke vault access. Validation, deployment, health checks, drift detection and
        rollback are handled per configuration type.
      </p>
      <p>
        This app deliberately never touches vaults or the secret items inside them - 1Password's public
        Connect API is secret-oriented and exposes no config-as-code surface for vaults themselves. See
        the Setup Guide and README for the full picture.
      </p>
    </AppOverview>
  )
}
