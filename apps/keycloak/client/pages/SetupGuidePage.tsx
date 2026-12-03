import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an admin service account in Keycloak',
    content: (
      <>
        <p>
          In Keycloak, create (or reuse) a confidential client to act as the admin service account. On
          that client enable <strong>Service accounts roles</strong>, then under{' '}
          <strong>Service account roles</strong> assign the realm-management role{' '}
          <code>manage-clients</code> (plus <code>view-realm</code>) for the realm you want to manage. Copy
          the client&apos;s <strong>Client ID</strong> and its <strong>Client secret</strong>.
        </p>
        <p>
          Alternatively you can use an admin username + password (the built-in <code>admin-cli</code>{' '}
          password grant).
        </p>
      </>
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
            <strong>Endpoint</strong> — your Keycloak server base URL (e.g.{' '}
            <code>https://keycloak.example.com</code>)
          </li>
          <li>
            <strong>Admin client-id</strong> — the service-account client&apos;s Client ID, or the admin
            username if you use the password grant
          </li>
          <li>
            <strong>Client secret</strong> — the client&apos;s Client secret; with an admin username, enter
            its password in the <strong>Password</strong> field instead
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify: the app obtains an admin token (
          <code>POST /realms/&#123;realm&#125;/protocol/openid-connect/token</code>) and reads the realm (
          <code>GET /admin/realms/&#123;realm&#125;</code>). Saving the connection also registers the
          Keycloak realm as a deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Set the managed realm',
    content: (
      <p>
        Set the <strong>Managed realm</strong> in the app&apos;s settings if it is not <code>master</code>.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Open the <strong>Configuration Canvas</strong>, pick the Keycloak <strong>Clients</strong>{' '}
        configuration type, author your clients (client ID, name, protocol, enabled, public/confidential,
        standard flow, redirect URIs), and deploy through the pipeline. Deploy upserts by client ID; drift
        detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Keycloak — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
