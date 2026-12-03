import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate a Dashboard API key in Meraki',
    content: (
      <p>
        In the Meraki dashboard, go to <strong>Organization &gt; Settings</strong> and enable{' '}
        <strong>Dashboard API access</strong>. Then, from your admin profile page, click{' '}
        <strong>Generate new API key</strong> and copy it — Meraki shows it only once. The key inherits
        the permissions of the admin who generated it, so that admin's grants should cover everything
        this app manages.
      </p>
    ),
  },
  {
    title: 'Create an environment',
    content: (
      <p>
        Every connection and deployment belongs to an environment, such as Production. Create one if
        your organization has none yet.
      </p>
    ),
    action: { label: 'Open Environments', href: '/environments' },
    completes: 'environment',
  },
  {
    title: 'Add a connection',
    content: (
      <>
        <p>On the Connections page, add a connection with:</p>
        <ul>
          <li>
            <strong>Endpoint</strong> — a human label for your Meraki organization (e.g. your
            organization's name). Meraki's API base is fixed for every organization, so it is never
            used as a network address.
          </li>
          <li>
            <strong>API key</strong> — the Meraki Dashboard API key
          </li>
        </ul>
        <p>
          The app sends the key as <code>Authorization: Bearer &lt;key&gt;</code> to{' '}
          <code>https://api.meraki.com/api/v1</code> on every request. Saving the connection also
          registers the organization as a <code>meraki-organization</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <>
        <p>
          Author a configuration in the Configuration Canvas, get it approved, and deploy it to an
          environment from the pipeline.
        </p>
        <p>
          Every config type's canvas item targets one Meraki <strong>network</strong> by its{' '}
          <code>network_id</code> (e.g. <code>L_646829496481099008</code>) — find it in the dashboard
          URL for that network, or via{' '}
          <code>GET /organizations/&#123;organizationId&#125;/networks</code>.
        </p>
      </>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Cisco Meraki — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return (
    <SetupGuide steps={STEPS}>
      <section>
        <h2>Per-type notes</h2>
        <p>
          <strong>Group Policies</strong> reconcile by name (Meraki assigns the id); the schema beyond
          name is authored as one JSON block.
        </p>
        <p>
          <strong>Appliance VLANs</strong> reconcile by a VLAN id you choose (1-4094), and require VLANs
          to already be <strong>enabled</strong> on the network (Security &amp; SD-WAN &gt; Addressing
          &amp; VLANs) — this app checks that but does not enable it for you.
        </p>
      </section>
    </SetupGuide>
  )
}
