import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Generate API keys in Tenable Vulnerability Management',
    content: (
      <>
        <p>
          In Tenable Vulnerability Management, go to{' '}
          <strong>Settings &gt; My Account &gt; API Keys</strong> and generate a key pair. Tenable
          shows the <strong>access key</strong> and <strong>secret key</strong> once — copy both.
        </p>
        <p>The account you generate keys for needs permission to manage what this app configures.</p>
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
            <strong>Endpoint</strong> — the Tenable API base URL. Use <code>https://cloud.tenable.com</code>{' '}
            for the global endpoint; enter another host only for a dedicated or FedRAMP deployment.
          </li>
          <li>
            <strong>Access key</strong> — the Tenable <em>access key</em>
          </li>
          <li>
            <strong>Secret key</strong> — the Tenable <em>secret key</em>
          </li>
        </ul>
        <p>
          The app authenticates every request with <code>X-ApiKeys: accessKey=…; secretKey=…</code> —
          there is no login step. Saving the connection also registers the Tenable tenant as a deploy
          target (type <code>tenable-vm-tenant</code>).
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
        Author a configuration in the Configuration Canvas and deploy it through the pipeline —
        validate, deploy, health check, drift detection and rollback are handled per configuration
        type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** Tenable Vulnerability Management — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
