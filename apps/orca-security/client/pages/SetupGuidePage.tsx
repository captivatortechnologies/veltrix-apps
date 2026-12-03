import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API token in Orca',
    content: (
      <>
        <p>
          In Orca, go to <strong>Settings &gt; Users &amp; Permissions &gt; API</strong>, open{' '}
          <strong>API Tokens</strong> and click <strong>Add API Token</strong>. Give it permissions to
          manage what this app configures.
        </p>
        <p>
          Copy the token — it is sent to the Orca REST API in the{' '}
          <code>Authorization: Token &lt;token&gt;</code> header.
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
            <strong>Endpoint</strong> — your regional Orca API host. Leave it as{' '}
            <code>api.orcasecurity.io</code> for US tenants; EU tenants use{' '}
            <code>api.eu.orcasecurity.io</code>
          </li>
          <li>
            <strong>API token</strong> — the Orca API token
          </li>
        </ul>
        <p>
          Saving the connection also registers the <strong>orca-tenant</strong> deploy target.
        </p>
      </>
    ),
    action: { label: 'Open Connections', page: '/connections' },
    completes: 'connection',
  },
  {
    title: 'Optional: set the API Endpoint app setting',
    content: (
      <p>
        You can also set the <strong>API Endpoint</strong> app setting instead of a per-connection host.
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

/** Orca Security — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
