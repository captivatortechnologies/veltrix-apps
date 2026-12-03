import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Register an API 2.0 application in Mimecast',
    content: (
      <p>
        In the Mimecast Admin Console, register an <strong>API 2.0 application</strong> and
        assign it a role that grants <strong>Services | URL Protection | Edit</strong>. Generate
        its credentials and copy the <strong>Client ID</strong> and <strong>Client Secret</strong>.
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
            <strong>Endpoint</strong> — <code>https://api.services.mimecast.com</code>. Informational
            only — the API base URL is set in the app's settings
          </li>
          <li>
            <strong>Client ID</strong> — the application's Client ID
          </li>
          <li>
            <strong>Client secret</strong> — the application's Client Secret
          </li>
        </ul>
        <p>
          The app exchanges these for a short-lived Bearer token via OAuth2 client credentials
          (<code>POST /oauth/token</code>), refreshing it automatically as it expires. Use{' '}
          <strong>Test</strong> to verify the token and role. Saving the connection also registers the{' '}
          <strong>mimecast</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Check the API base URL',
    content: (
      <p>
        The default base URL is <code>https://api.services.mimecast.com</code> — override it in the
        app's settings only if your tenant uses a different gateway host.
      </p>
    ),
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <p>
        Author a configuration in the Configuration Canvas and deploy it. Managed URLs are
        matched by their URL identity and applied as delete + recreate, since Mimecast has no
        update API for them.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Mimecast — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
