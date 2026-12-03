import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create API credentials in Sophos Central',
    content: (
      <>
        <p>
          Sign in to <strong>Sophos Central Admin</strong> as a Super Admin, go to{' '}
          <strong>Global Settings &gt; API Credentials</strong>, and add a new set of credentials. This
          is a TENANT-level service principal — it authenticates against your own tenant only, not a
          partner or organization (Enterprise) account. It should be able to manage what this app
          configures.
        </p>
        <p>See Sophos's own Getting Started as a Tenant guide for the exact steps.</p>
      </>
    ),
    action: {
      label: 'Getting Started as a Tenant',
      href: 'https://developer.sophos.com/getting-started-tenant',
    },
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
            <strong>Endpoint</strong> — only a human label (e.g. your tenant's name). There is no
            per-tenant API host to configure — the app discovers your tenant's data-region host
            automatically on every connection.
          </li>
          <li>
            <strong>Client ID</strong> — the service principal's Client ID
          </li>
          <li>
            <strong>Client secret</strong> — the service principal's Client Secret
          </li>
        </ul>
        <p>
          The app exchanges these for a bearer token via{' '}
          <code>POST https://id.sophos.com/api/v2/oauth2/token</code> (OAuth2 client-credentials
          grant), then calls <code>GET https://api.central.sophos.com/whoami/v1</code> to discover your
          tenant id and its data-region API host. Every subsequent request carries{' '}
          <code>Authorization: Bearer &lt;token&gt;</code> and{' '}
          <code>X-Tenant-ID: &lt;tenant-id&gt;</code>.
        </p>
        <p>
          Saving the connection also registers the tenant as a <code>sophos-tenant</code> deploy
          target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas, get it approved, and deploy it to an
        environment from the pipeline.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Sophos Central — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return (
    <SetupGuide steps={STEPS}>
      <section>
        <h2>Per-type notes</h2>
        <p>
          <strong>Endpoint Policies</strong> reconcile by (name, type) — <code>type</code> is immutable
          after creation. The policy's <code>appliesTo</code> and <code>settings</code> are authored as
          JSON, since Sophos documents their shape as "keys have specific names documented here" rather
          than a fixed schema.
        </p>
        <p>
          <strong>Endpoint Groups</strong> use a static endpoint-id list — Sophos has no
          dynamic/query-based group membership. Find endpoint UUIDs via the Sophos Central console or{' '}
          <code>GET /endpoint/v1/endpoints</code>.
        </p>
        <p>
          <strong>Blocked Items</strong> have no update API — a changed item is deleted and recreated.
        </p>
      </section>
    </SetupGuide>
  )
}
