import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const SCOPES = ['Destination Lists (read/write)']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in Cisco Umbrella',
    content: (
      <>
        <p>
          In the Umbrella dashboard, go to <strong>Admin &gt; API Keys</strong> and create a new API
          key. Give it the <strong>Destination Lists</strong> scope with read/write access. Copy the{' '}
          <strong>API Key</strong> and <strong>API Secret</strong> — the secret is shown only once.
        </p>
        <p>Grant the key these scopes:</p>
        <div>
          {SCOPES.map((s) => (
            <Badge key={s} variant="primary" size="sm">
              {s}
            </Badge>
          ))}
        </div>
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
            <strong>Endpoint</strong> — informational only; the Umbrella API base URL is fixed to{' '}
            <code>https://api.umbrella.com</code>
          </li>
          <li>
            <strong>API Key</strong> — the API Key
          </li>
          <li>
            <strong>API Secret</strong> — the API Secret
          </li>
        </ul>
        <p>
          The app exchanges the key + secret for a short-lived bearer token via the Umbrella OAuth2
          client-credentials flow (<code>POST /auth/v2/token</code>) on every run — the secret is never
          sent to any endpoint other than the token endpoint.
        </p>
        <p>
          Use <strong>Test</strong> to verify the key/secret against the destination lists endpoint.
          Saving the connection also registers the <code>cisco-umbrella</code> deploy target.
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
        Author a configuration in the Configuration Canvas and deploy it through the pipeline.
        Destination lists are matched by name and the Umbrella list id is stored after deploy so a
        rename updates the same list; a list's destinations are synced to exactly what you declare.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Cisco Umbrella — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
