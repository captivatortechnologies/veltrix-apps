import React from 'react'
import { SetupGuide, type SetupGuideStep } from '@veltrixsecops/app-sdk/ui'

const STEPS: SetupGuideStep[] = [
  {
    title: 'Create an API key in TheHive',
    content: (
      <p>
        In TheHive, open your <strong>user profile → API keys</strong> and create (or reuse) an API key
        for an account with organisation-admin rights (case templates are an organisation-level
        setting).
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
            <strong>Endpoint</strong> — your TheHive URL (443 behind a proxy, or <code>:9000</code>{' '}
            direct)
          </li>
          <li>
            <strong>API key</strong> — the TheHive API key. TheHive authenticates with the key alone
            (sent as a <code>Bearer</code> token) — no username is required.
          </li>
        </ul>
        <p>
          Use <strong>Test</strong> to verify TheHive is reachable and the key authenticates (GET{' '}
          <code>/api/v1/user/current</code>). Saving the connection also registers the TheHive instance
          as a deploy target.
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
        Open the <strong>Configuration Canvas</strong>, pick the TheHive{' '}
        <strong>Case Templates</strong> configuration type, author your templates (name, display name,
        title prefix, severity, TLP/PAP, tags, description, tasks), and deploy through the pipeline.
        Templates upsert by name; drift detection and rollback are handled per type.
      </p>
    ),
    action: { label: 'Open Pipeline', page: '/pipeline' },
    completes: 'deployment',
  },
]

/** TheHive — Setup Guide, rendered by the platform's shared Setup Guide. */
export default function SetupGuidePage() {
  return <SetupGuide steps={STEPS} />
}
