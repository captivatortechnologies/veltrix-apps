import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate an API token in Kandji',
    content: (
      <>
        <p>
          In the Kandji web app, go to <strong>Settings &gt; Access</strong> and generate an{' '}
          <strong>API Token</strong>. This page also shows your tenant's exact API URL - copy it verbatim:
        </p>
        <ul>
          <li>
            US region: <code>https://yourcompany.api.kandji.io</code>
          </li>
          <li>
            EU region: <code>https://yourcompany.api.eu.kandji.io</code>
          </li>
        </ul>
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
            <strong>Endpoint</strong> - your Kandji tenant API URL from Settings &gt; Access, exactly as
            Kandji shows it (e.g. <code>https://yourcompany.api.kandji.io</code>)
          </li>
          <li>
            <strong>API token</strong> - the token you generated in Kandji
          </li>
        </ul>
        <p>
          Every request sends it as <code>Authorization: Bearer &lt;token&gt;</code> - there is no token
          exchange or expiry to manage. Saving the connection also registers a{' '}
          <strong>kandji-tenant</strong> deploy target, so Deploy is enabled immediately.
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
        Author a configuration in the Configuration Canvas and deploy it through the pipeline. Note:
        deleting a Blueprint via this app is destructive - it un-manages every device currently assigned
        to it in Kandji.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Kandji - Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
