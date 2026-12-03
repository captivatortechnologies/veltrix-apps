import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create a service account in Wiz',
    content: (
      <>
        <p>
          In Wiz, go to <strong>Settings &gt; Service Accounts</strong> and create a{' '}
          <strong>Custom Integration (GraphQL API)</strong> service account. Grant it the API scopes for
          what this app manages.
        </p>
        <p>
          Wiz shows the <strong>Client ID</strong> and <strong>Client Secret</strong> once — copy both.
          The secret is exchanged for a short-lived Bearer token via OAuth2 client credentials.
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
            <strong>Endpoint</strong> — your regional Wiz API host (find it in Wiz under{' '}
            <strong>Settings &gt; Tenant</strong>, e.g. <code>api.us17.app.wiz.io</code>)
          </li>
          <li>
            <strong>Client ID</strong> — the Wiz service account Client ID
          </li>
          <li>
            <strong>Client secret</strong> — the Wiz service account Client Secret
          </li>
        </ul>
        <p>
          Saving the connection also registers the Wiz tenant as a deploy target (type{' '}
          <code>wiz-tenant</code>).
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Legacy authentication only: set the Auth Endpoint',
    content: (
      <p>
        If your tenant uses the legacy authentication backend, set the <strong>Auth Endpoint</strong>{' '}
        app setting to <code>https://auth.wiz.io/oauth/token</code> (the default is{' '}
        <code>https://auth.app.wiz.io/oauth/token</code>). The OAuth audience is derived automatically.
      </p>
    ),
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

/** Wiz — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
