import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in Cato',
    content: (
      <>
        <p>
          In the Cato Management Application, go to <strong>Administration &gt; API Keys</strong> and
          click <strong>+ New</strong>. Scope the key's role to what this app manages.
        </p>
        <p>Copy the generated API key - it is shown once.</p>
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
            <strong>Endpoint</strong> - your Cato <strong>Account ID</strong> (Cato Management
            Application, top-right account switcher, or <strong>Administration &gt; API Keys</strong>),
            e.g. <code>12345</code>
          </li>
          <li>
            <strong>Cato API Key</strong> (the API token) - the Cato API Key. No username is used -
            Cato authenticates with the API Key alone.
          </li>
        </ul>
        <p>
          Every request sends the key as the <code>x-api-key</code> header, alongside{' '}
          <code>x-account-id</code> and an <code>accountId</code> GraphQL argument identifying your
          tenant. Saving the connection also registers the account as a <code>cato-account</code>{' '}
          deploy target.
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
        Internet/WAN Firewall, Application Control and TLS Inspection rules are staged into your own
        private draft revision and only take effect once deploy publishes it - exactly like Cato's own
        change-management workflow.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Cato Networks - Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
