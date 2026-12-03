import React from 'react'
import { AppOverview } from '@veltrixsecops/app-sdk/ui'

/**
 * pfSense — Overview. The platform's shared Overview shows setup progress, the pipeline at
 * a glance and the configuration types; this page supplies only the description.
 */
export default function OverviewPage() {
  return (
    <AppOverview>
      <p>
        Manages pfSense firewall configuration as code. pfSense CE ships no REST API of its own — this
        app talks to the third-party <strong>pfSense REST API package</strong> (pfSense-pkg-RESTAPI),
        which must be installed on the firewall first (see the Setup Guide). Create a configuration in
        the Configuration Canvas and deploy it through the pipeline — validate, deploy, health check,
        drift detection and rollback are all handled per configuration type. Pending changes are applied
        in one batch per deploy via each subsystem's own apply endpoint: firewall/NAT config types share{' '}
        <code>/firewall/apply</code>, virtual IPs use <code>/firewall/virtual_ip/apply</code>, gateways
        and static routes use <code>/routing/apply</code>, and DNS Resolver overrides use{' '}
        <code>/services/dns_resolver/apply</code> — local users and groups apply immediately and use no
        separate endpoint at all. See the README's Coverage section for the full list.
      </p>
    </AppOverview>
  )
}
