import React from 'react'
import { AppLink, SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API client in Akamai',
    content: (
      <p>
        In <strong>Akamai Control Center → Identity &amp; access</strong>, create an API client with
        authorization for the <strong>Network Lists</strong> API. Download its <code>.edgerc</code> — it
        contains four values: <code>host</code>, <code>client_token</code>, <code>client_secret</code>{' '}
        and <code>access_token</code>.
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
        <p>On the Connections page, add a connection with the EdgeGrid values:</p>
        <ul>
          <li>
            <strong>Endpoint</strong> — your Akamai API <code>host</code> (the HTTPS host from the{' '}
            <code>.edgerc</code>, e.g. <code>akab-xxxxxxxxxxxxxxxx.luna.akamaiapis.net</code>)
          </li>
          <li>
            <strong>Client token</strong> (the username) — the <code>client_token</code>
          </li>
          <li>
            <strong>Access token</strong> (the API token) — the <code>access_token</code>
          </li>
          <li>
            <strong>Password</strong> — the <code>client_secret</code>
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify the API is reachable and the EdgeGrid signature
          authenticates (GET <code>/network-list/v2/network-lists</code>). Saving the connection also
          registers the Akamai host as a deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Create and deploy a configuration',
    content: (
      <>
        <p>
          Open the <strong>Configuration Canvas</strong>, pick the Akamai <strong>Network Lists</strong>{' '}
          configuration type, author your lists (name, type, description, elements), and deploy through
          the pipeline. Drift detection and rollback are handled per type.
        </p>
        <p>
          To activate the deployed list, open{' '}
          <AppLink page="/config/network-list-activation">Network List Activation</AppLink>{' '}
          and select the list and target network. Verify the staging result before activating in production.
        </p>
      </>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Akamai — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
