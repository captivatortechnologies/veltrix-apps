import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API token in Okta',
    content: (
      <>
        <p>
          In the Okta Admin console, go to <strong>Security &gt; API &gt; Tokens</strong> and
          create a token. An Okta API token inherits the permissions of the admin who created it,
          so create it as an admin scoped to what this app manages.
        </p>
        <p>Copy the token value — Okta shows it once.</p>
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
            <strong>Endpoint</strong> — your Okta org domain (e.g. <code>dev-12345.okta.com</code> or{' '}
            <code>acme.oktapreview.com</code>)
          </li>
          <li>
            <strong>API token (SSWS)</strong> — the Okta API token. No username is required.
          </li>
        </ul>
        <p>
          The app authenticates every request with <code>Authorization: SSWS &lt;token&gt;</code>.
          Saving the connection also registers the <strong>okta-org</strong> deploy target.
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
        Author a configuration in the Configuration Canvas and deploy it through the
        pipeline. Note: Okta requires some objects (group rules) to be deactivated before they
        can be changed, and it protects built-in objects (default policies, the Everyone group,
        system network zones) — the app handles both.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Okta — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
