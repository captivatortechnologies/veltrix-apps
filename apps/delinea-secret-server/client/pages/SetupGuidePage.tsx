import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Prepare an API user in Secret Server',
    content: (
      <p>
        In Secret Server, use (or create) a dedicated <strong>API user</strong> whose permissions are
        scoped to what this app manages, and enable <strong>Webservices</strong> (Admin →
        Configuration → General → <em>Enable Webservices</em>).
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
        <p>
          On the Connections page, add a connection using the Username / Password auth method, with:
        </p>
        <ul>
          <li>
            <strong>Endpoint</strong> — your Secret Server <strong>base URL</strong> — on-prem{' '}
            <code>https://&lt;host&gt;/SecretServer</code>, cloud{' '}
            <code>https://&lt;tenant&gt;.secretservercloud.com</code>
          </li>
          <li>
            <strong>Username</strong> — the Secret Server API user
          </li>
          <li>
            <strong>Password</strong> — that user's password
          </li>
        </ul>
        <p>
          The app runs the OAuth2 <strong>password grant</strong> — it POSTs{' '}
          <code>grant_type=password</code> + the username/password to{' '}
          <code>&lt;base&gt;/oauth2/token</code>, then sends the returned access token as the{' '}
          <code>Authorization: Bearer</code> header.
        </p>
        <p>
          Use <strong>Test</strong> to verify the OAuth2 logon and API reachability (
          <code>GET /api/v1/folders?take=1</code>). Saving the connection registers a{' '}
          <code>delinea-secret-server</code> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Choose whether to verify the TLS certificate',
    content: (
      <p>
        On-prem Secret Server often presents a self-signed certificate — leave <em>Verify TLS
        certificate</em> off (the default) for it, and turn it on for cloud.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Open the <strong>Configuration Canvas</strong> and pick a configuration type — grouped in the
        sidebar under <strong>Vault Structure</strong> (Folders, Secret Policies),{' '}
        <strong>Access &amp; Identity</strong> (Groups, Users, IP Address Restrictions) and{' '}
        <strong>Distributed Engines</strong> (Sites, Connection Managers, Distributed Engine
        Configuration) — author your configuration, and deploy through the pipeline. Drift detection
        and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Delinea Secret Server — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
