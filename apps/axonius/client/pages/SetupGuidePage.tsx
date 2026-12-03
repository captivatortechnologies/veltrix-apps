import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Get an API key and secret in Axonius',
    content: (
      <p>
        In Axonius, open your <strong>account page</strong> (gear icon → My Account, or{' '}
        <code>https://&lt;tenant&gt;/account</code>) and copy the <strong>API Key</strong> and{' '}
        <strong>API Secret</strong>. On Axonius 6.1.74 and later the REST API is only accessible via a{' '}
        <strong>service account</strong>, so create one and use its key/secret.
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
            <strong>Endpoint</strong> — your Axonius tenant (its HTTPS address on 443, e.g.{' '}
            <code>tenant.axonius.com</code>)
          </li>
          <li>
            <strong>API key</strong> (the username) — the Axonius API Key
          </li>
          <li>
            <strong>API secret</strong> (the token) — the Axonius API Secret
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify Axonius is reachable and the key and secret authenticate
          (GET <code>api/settings/meta/about</code>). Saving the connection also registers the Axonius
          tenant as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the Axonius <strong>Saved Queries</strong>{' '}
        configuration type, author your queries (name, asset module, AQL filter, columns), and deploy
        through the pipeline. Drift detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Axonius — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
