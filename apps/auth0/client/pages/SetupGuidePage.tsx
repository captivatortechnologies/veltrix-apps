import React from 'react'
import { Badge, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const SCOPES = ['read:clients']

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a Machine to Machine application in Auth0',
    content: (
      <>
        <p>
          In Auth0, go to <strong>Applications → Applications</strong> and create a{' '}
          <strong>Machine to Machine</strong> application authorized for the{' '}
          <strong>Auth0 Management API</strong>. Start with the connection test scope:
        </p>
        <div>
          {SCOPES.map((scope) => (
            <Badge key={scope} variant="primary" size="sm">
              {scope}
            </Badge>
          ))}
        </div>
        <p>
          User Management requires the read and write scopes for each selected operation.
          Organization colors use <code>read:organizations</code> and <code>update:organizations</code>.
          Use the exact user, organization and role IDs in each canvas.
        </p>
        <p>
          Copy the M2M application's <strong>Client ID</strong> and <strong>Client Secret</strong>.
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
            <strong>Endpoint</strong> — your Auth0 tenant domain (e.g. <code>acme.us.auth0.com</code>)
          </li>
          <li>
            <strong>Client ID</strong> — the Machine-to-Machine application's Client ID
          </li>
          <li>
            <strong>Client Secret</strong> — the Machine-to-Machine application's Client Secret
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the token mints (client-credentials grant) and the
          Management API answers (GET <code>/api/v2/clients</code>). Saving the connection also
          registers the Auth0 tenant as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Auth0{' '}
        <strong>Applications (Clients)</strong> configuration type, author your applications (name,
        application type, callback / logout / web-origin URLs, token endpoint auth method), and deploy
        through the pipeline. Applications are upserted by name; drift detection and rollback are
        handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Auth0 — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
