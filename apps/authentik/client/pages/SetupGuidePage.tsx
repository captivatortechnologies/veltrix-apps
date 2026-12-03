import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API token in authentik',
    content: (
      <>
        <p>
          In authentik, go to <strong>Directory → Tokens</strong> (or create a dedicated Service account
          and copy its auto-generated token) and create a token for a user with permission to manage
          everything this app manages.
        </p>
        <p>
          Copy the token value — authentik shows it once. It is a static, long-lived credential sent as{' '}
          <code>Authorization: Bearer &lt;token&gt;</code> on every API call (no OAuth exchange).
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
            <strong>Endpoint</strong> — your authentik instance host (e.g.{' '}
            <code>authentik.example.com</code>)
          </li>
          <li>
            <strong>API token</strong> — the token you copied. No username is required.
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the token is accepted (
          <code>GET /api/v3/core/applications/?page_size=1</code>). Saving the connection also registers
          the instance as a deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Check the Verify TLS certificate setting',
    content: (
      <p>
        A fresh self-hosted authentik instance commonly runs behind a self-signed certificate — leave
        the app's <strong>Verify TLS certificate</strong> setting off until a trusted certificate is in
        place.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <>
        <p>
          Open the <strong>Configuration Canvas</strong> and pick one of authentik's four configuration
          types. Each is upserted by its own identity and gets drift detection + rollback:
        </p>
        <ul>
          <li>
            <strong>Applications</strong> (by slug) — name, slug, an optional bound Provider pk, policy
            engine mode, UI group and display metadata.
          </li>
          <li>
            <strong>OAuth2/OpenID Providers</strong> (by name) — client type/id, an authorization and
            invalidation flow (by Flow UUID), redirect URIs and scope mappings. Deploy one of these
            first, then paste its pk into an Application's <strong>Provider</strong> field to bind them.
          </li>
          <li>
            <strong>Groups</strong> (by name) — the superuser flag, an optional parent group and custom
            attributes. Group membership and RBAC roles are managed directly in authentik.
          </li>
          <li>
            <strong>Flows</strong> (by slug) — title, designation and the required authentication level.
            A deployed flow's UUID can be pasted into a Provider's Authorization/Invalidation Flow
            fields.
          </li>
        </ul>
        <p>
          Provider/flow references are authored as plain UUIDs (no live picker yet) — copy them from
          authentik's admin interface or from this app's own deploy artifacts.
        </p>
      </>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** authentik — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
